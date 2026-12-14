'use client';

import { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { Send, Paperclip, Mic, Trash2, Square, Loader2, Zap, Smile, StickyNote } from 'lucide-react';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { useAudioRecorder } from '../hooks/use-audio-recorder';
import { quickRepliesService, type QuickReplyAttachment } from '@/features/quick-replies/services/quick-replies.service';
import { AttachmentChips } from '@/features/quick-replies/components/attachments-picker';
import { useOrgId } from '@/hooks/use-org-query-key';

interface ChatInputProps {
  onSend: (text: string) => Promise<void>;
  onSendAudio?: (blob: Blob) => Promise<void>;
  onSendFile?: (file: File, index: number) => Promise<void>;
  disabled?: boolean;
  /** Muda quando o operador clica em "Responder" — leva o cursor pro campo. */
  focusKey?: string | null;
  /** Nome do contato da conversa — usado pra substituir {{nome}} nas respostas rápidas. */
  contactName?: string | null;
  /** Arquivos soltos no painel da conversa (drag & drop). */
  incomingFiles?: { files: File[]; key: number } | null;
  /** Envia um anexo já hospedado (anexos de resposta rápida). */
  onSendAttachment?: (att: QuickReplyAttachment, index: number) => Promise<void>;
  /** Nota interna (só a equipe vê). Quando presente, aparece a chave Mensagem/Nota. */
  onSendNote?: (text: string) => Promise<void>;
}

// Espelha o whitelist do backend (UploadsService.ALLOWED_MEDIA_MIME) — o
// accept é só UX; a validação real acontece no upload.
const FILE_ACCEPT = [
  'image/*',
  'video/*',
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.txt',
  '.csv',
  '.zip',
].join(',');

// Paleta curada de emojis "comerciais" pro atendimento — joia, carinhas,
// check/x, e reforços positivos. Ordem pensada pro uso do dia a dia de vendas.
const EMOJI_PALETTE: { char: string; label: string }[] = [
  { char: '👍', label: 'joia' },
  { char: '👎', label: 'não' },
  { char: '✅', label: 'check verde' },
  { char: '❌', label: 'x errado' },
  { char: '😊', label: 'sorrindo' },
  { char: '🙂', label: 'tranquilo' },
  { char: '😉', label: 'piscadinha' },
  { char: '😅', label: 'alívio' },
  { char: '🤝', label: 'acordo' },
  { char: '🙏', label: 'obrigado' },
  { char: '👏', label: 'parabéns' },
  { char: '💪', label: 'força' },
  { char: '🔥', label: 'top' },
  { char: '🎉', label: 'comemorar' },
  { char: '❤️', label: 'coração' },
  { char: '👌', label: 'ok' },
  { char: '⏰', label: 'horário' },
  { char: '📌', label: 'importante' },
  { char: '⚠️', label: 'atenção' },
  { char: '💰', label: 'dinheiro' },
  { char: '📦', label: 'pedido' },
  { char: '🚀', label: 'bora' },
  { char: '✔️', label: 'confirmado' },
  { char: '😎', label: 'estilo' },
];

export function ChatInput({ onSend, onSendAudio, onSendFile, disabled, contactName, focusKey, incomingFiles, onSendAttachment, onSendNote }: ChatInputProps) {
  const [text, setText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isSendingAudio, setIsSendingAudio] = useState(false);
  const [isSendingFile, setIsSendingFile] = useState(false);
  // Anexos da resposta rápida escolhida — saem antes do texto ao enviar.
  const [pendingAttachments, setPendingAttachments] = useState<QuickReplyAttachment[]>([]);
  // Modo nota interna: o texto vira recado pra equipe e NÃO vai pro cliente.
  const [noteMode, setNoteMode] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recorder = useAudioRecorder();

  useEffect(() => {
    if (focusKey) textareaRef.current?.focus();
  }, [focusKey]);

  // ─── Respostas rápidas (gatilho "/") ──────────────────────────────
  const orgId = useOrgId();
  const [slashIndex, setSlashIndex] = useState(0);
  const [slashDismissed, setSlashDismissed] = useState(false);

  // só dispara a busca quando o texto é "/" + uma palavra (sem espaço/quebra)
  const slashQuery = useMemo(() => {
    const m = text.match(/^\/(\S*)$/);
    return m ? m[1].toLowerCase() : null;
  }, [text]);

  const { data: quickReplies = [] } = useQuery({
    queryKey: ['quick-replies', orgId],
    queryFn: () => quickRepliesService.list(),
    enabled: slashQuery !== null,
    staleTime: 60_000,
  });

  const slashMatches = useMemo(() => {
    if (slashQuery === null) return [];
    const q = slashQuery;
    return quickReplies
      .filter(
        (r) =>
          r.shortcut.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [quickReplies, slashQuery]);

  const slashOpen = slashQuery !== null && !slashDismissed && slashMatches.length > 0;

  useEffect(() => {
    setSlashIndex(0);
    setSlashDismissed(false);
  }, [slashQuery]);

  // Substitui variáveis da resposta rápida pelo dado do contato:
  //   {{nome}} → nome completo · {{primeiro_nome}} → primeiro nome.
  // Sem nome cadastrado, remove o token e limpa espaço/pontuação órfãos
  // (pra não sair "Olá , tudo bem?").
  const substituteVars = useCallback(
    (content: string): string => {
      const full = (contactName ?? '').trim();
      const first = full.split(/\s+/)[0] ?? '';
      let out = content
        .replace(/\{\{\s*(primeiro_nome|primeironome)\s*\}\}/gi, first)
        .replace(/\{\{\s*nome\s*\}\}/gi, full);
      if (!full) {
        out = out
          .replace(/\s{2,}/g, ' ')
          .replace(/\s+([,.!?;:])/g, '$1')
          .trim();
      }
      return out;
    },
    [contactName],
  );

  const applyQuickReply = useCallback(
    (rawContent: string, attachments: QuickReplyAttachment[] = []) => {
      const content = substituteVars(rawContent);
      setText(content);
      setPendingAttachments(onSendAttachment && !noteMode ? attachments : []);
      setSlashDismissed(true);
      requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (el) {
          el.focus();
          el.style.height = 'auto';
          el.style.height = Math.min(el.scrollHeight, 160) + 'px';
          el.setSelectionRange(content.length, content.length);
        }
      });
    },
    [substituteVars, onSendAttachment, noteMode],
  );

  // Emoji picker — insere o emoji na posição do cursor (mantém o texto já
  // digitado em volta) e devolve o foco pro textarea.
  const [emojiOpen, setEmojiOpen] = useState(false);
  const insertEmoji = useCallback(
    (emoji: string) => {
      const el = textareaRef.current;
      const start = el?.selectionStart ?? text.length;
      const end = el?.selectionEnd ?? text.length;
      const next = text.slice(0, start) + emoji + text.slice(end);
      setText(next);
      requestAnimationFrame(() => {
        const e2 = textareaRef.current;
        if (e2) {
          e2.focus();
          const pos = start + emoji.length;
          e2.setSelectionRange(pos, pos);
          e2.style.height = 'auto';
          e2.style.height = Math.min(e2.scrollHeight, 160) + 'px';
        }
      });
    },
    [text],
  );

  const handleSubmit = useCallback(async () => {
    const trimmed = text.trim();
    if (noteMode && onSendNote) {
      if (!trimmed || isSending) return;
      setIsSending(true);
      try {
        await onSendNote(trimmed);
        setText('');
        if (textareaRef.current) textareaRef.current.style.height = 'auto';
      } catch (err: any) {
        toast.error(err?.response?.data?.message || err?.message || 'Erro ao salvar nota');
      } finally {
        setIsSending(false);
      }
      return;
    }
    if ((!trimmed && pendingAttachments.length === 0) || isSending) return;
    setIsSending(true);
    try {
      if (pendingAttachments.length && onSendAttachment) {
        for (let i = 0; i < pendingAttachments.length; i++) {
          await onSendAttachment(pendingAttachments[i], i);
        }
        setPendingAttachments([]);
      }
      if (trimmed) await onSend(trimmed);
      setText('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    } finally {
      setIsSending(false);
    }
  }, [text, isSending, onSend, pendingAttachments, onSendAttachment, noteMode, onSendNote]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Menu de respostas rápidas aberto: setas navegam, Enter/Tab inserem.
    if (slashOpen) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIndex((i) => (i + 1) % slashMatches.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIndex((i) => (i - 1 + slashMatches.length) % slashMatches.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        applyQuickReply(slashMatches[slashIndex].content, slashMatches[slashIndex].attachments ?? []);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashDismissed(true);
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleInput = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
  };

  const handleSendAudio = useCallback(async () => {
    if (!recorder.blob || !onSendAudio) return;
    setIsSendingAudio(true);
    try {
      await onSendAudio(recorder.blob);
      recorder.reset();
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || err?.message || 'Erro ao enviar áudio',
      );
    } finally {
      setIsSendingAudio(false);
    }
  }, [recorder, onSendAudio]);

  // Envia uma lista de arquivos em sequência (clipe, Ctrl+V ou arrastar).
  const sendFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0 || !onSendFile) return;
      setIsSendingFile(true);
      let failed = 0;
      // Em sequência (não em paralelo) pra chegarem na ordem escolhida.
      for (let i = 0; i < files.length; i++) {
        try {
          await onSendFile(files[i], i);
        } catch (err: any) {
          failed++;
          toast.error(
            `${files.length > 1 ? `${files[i].name}: ` : ''}${
              err?.response?.data?.message || err?.message || 'Erro ao enviar arquivo'
            }`,
          );
        }
      }
      if (files.length > 1 && failed === 0) toast.success(`${files.length} arquivos enviados`);
      setIsSendingFile(false);
    },
    [onSendFile],
  );

  useEffect(() => {
    if (!incomingFiles?.files.length) return;
    if (noteMode) {
      toast.info('Nota interna é só texto — volte pra "Mensagem" para enviar arquivos ao cliente.');
      return;
    }
    void sendFiles(incomingFiles.files);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingFiles?.key]);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files ?? []);
      // Limpa o value pra permitir reenviar o MESMO arquivo em seguida —
      // sem isso o onChange não dispara na segunda escolha.
      e.target.value = '';
      void sendFiles(files);
    },
    [sendFiles],
  );

  // Ctrl+V de imagem (print, mockup copiado): envia direto. Texto colado
  // segue o comportamento normal do campo.
  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      const files = Array.from(e.clipboardData?.files ?? []);
      if (files.length === 0 || !onSendFile) return;
      e.preventDefault();
      if (noteMode) {
        toast.info('Nota interna é só texto — volte pra "Mensagem" para enviar arquivos ao cliente.');
        return;
      }
      const named = files.map((f, idx) =>
        f.name && f.name !== 'image.png'
          ? f
          : new File([f], `colado-${Date.now()}-${idx + 1}.${(f.type.split('/')[1] || 'png').replace('jpeg', 'jpg')}`, { type: f.type }),
      );
      void sendFiles(named);
    },
    [onSendFile, sendFiles, noteMode],
  );

  const formatElapsed = (ms: number) => {
    const total = Math.floor(ms / 1000);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  if (disabled) {
    return (
      <div className="border-t border-zinc-200 bg-zinc-50 px-4 py-3 text-center text-sm text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/50">
        Conversa encerrada — reabra para enviar mensagens
      </div>
    );
  }

  // RECORDING MODE: shows a big bar with a pulsing red dot and the timer.
  if (recorder.state === 'recording') {
    return (
      <div className="border-t border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 dark:border-red-900/40 dark:bg-red-500/10">
          <button
            onClick={recorder.cancel}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-red-500 hover:bg-red-100 dark:hover:bg-red-500/20"
            aria-label="Cancelar gravação"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <div className="flex flex-1 items-center gap-2 text-sm text-red-700 dark:text-red-300">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
            </span>
            <span className="font-medium tabular-nums">{formatElapsed(recorder.elapsedMs)}</span>
            <span className="text-xs opacity-70">Gravando…</span>
          </div>
          <button
            onClick={recorder.stop}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-500 text-white hover:bg-red-600"
            aria-label="Parar gravação"
          >
            <Square className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // PREVIEW MODE: the recording finished, user can listen/discard/send.
  if (recorder.state === 'stopped' && recorder.blob) {
    const audioSrc = URL.createObjectURL(recorder.blob);
    return (
      <div className="border-t border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 dark:border-zinc-700 dark:bg-zinc-900">
          <button
            onClick={recorder.cancel}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-red-500 dark:hover:bg-zinc-800"
            aria-label="Descartar áudio"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <audio
            controls
            src={audioSrc}
            className="h-9 flex-1 min-w-0"
          />
          <button
            onClick={handleSendAudio}
            disabled={isSendingAudio}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            aria-label="Enviar áudio"
          >
            {isSendingAudio ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Enviar
          </button>
        </div>
        {recorder.error && (
          <p className="mt-1 text-xs text-red-500">{recorder.error}</p>
        )}
      </div>
    );
  }

  // IDLE MODE: text input + mic button.
  const canRecord = !!onSendAudio;
  const showMic = canRecord && !noteMode && !text.trim() && pendingAttachments.length === 0;

  return (
    <div className="relative border-t border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
      {slashOpen && (
        <div className="absolute bottom-full left-3 right-3 mb-2 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
          <div className="flex items-center gap-1.5 border-b border-zinc-100 px-3 py-1.5 dark:border-zinc-800">
            <Zap className="h-3 w-3 text-primary" />
            <span className="font-mono text-[10px] font-medium uppercase tracking-wide text-zinc-400">
              Respostas rápidas
            </span>
          </div>
          <div className="max-h-60 overflow-y-auto py-1">
            {slashMatches.map((qr, i) => (
              <button
                key={qr.id}
                type="button"
                onMouseEnter={() => setSlashIndex(i)}
                onClick={() => applyQuickReply(qr.content, qr.attachments ?? [])}
                className={`flex w-full flex-col gap-0.5 px-3 py-2 text-left transition-colors ${
                  i === slashIndex
                    ? 'bg-primary/[0.06] dark:bg-primary/10'
                    : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-primary">
                    /{qr.shortcut}
                  </span>
                  <span className="truncate text-[13px] font-medium text-zinc-800 dark:text-zinc-200">
                    {qr.title}
                  </span>
                </div>
                <span className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                  {qr.content}
                </span>
              </button>
            ))}
          </div>
          <div className="border-t border-zinc-100 px-3 py-1 text-[10px] text-zinc-400 dark:border-zinc-800">
            ↑↓ navegar · Enter inserir · Esc fechar
          </div>
        </div>
      )}
      {emojiOpen && (
        <>
          {/* Backdrop transparente: clicar fora fecha o picker. */}
          <button
            type="button"
            aria-hidden
            tabIndex={-1}
            onClick={() => setEmojiOpen(false)}
            className="fixed inset-0 z-10 cursor-default"
          />
          <div className="absolute bottom-full left-3 z-20 mb-2 w-72 rounded-xl border border-zinc-200 bg-white p-2 shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
            <div className="mb-1 px-1 font-mono text-[10px] font-medium uppercase tracking-wide text-zinc-400">
              Emojis
            </div>
            <div className="grid grid-cols-8 gap-0.5">
              {EMOJI_PALETTE.map((e) => (
                <button
                  key={e.char}
                  type="button"
                  title={e.label}
                  onClick={() => insertEmoji(e.char)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-xl hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  {e.char}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
      {onSendNote && (
        <div className="mb-2 flex items-center gap-1 text-xs">
          <button
            type="button"
            onClick={() => setNoteMode(false)}
            className={`rounded-md px-2.5 py-1 font-medium ${
              !noteMode ? 'bg-primary/10 text-primary' : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            Mensagem
          </button>
          <button
            type="button"
            onClick={() => {
              setNoteMode(true);
              setPendingAttachments([]);
              textareaRef.current?.focus();
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
              noteMode
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'
                : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            <StickyNote className="h-3.5 w-3.5" />
            Nota interna
          </button>
          {noteMode && <span className="ml-1 text-amber-700 dark:text-amber-300">o cliente não recebe</span>}
        </div>
      )}
      {pendingAttachments.length > 0 && (
        <div className="mb-2 flex items-center gap-2 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-2 dark:border-zinc-700 dark:bg-zinc-900">
          <span className="text-xs text-zinc-500">Vai junto:</span>
          <AttachmentChips
            items={pendingAttachments}
            onRemove={(i) => setPendingAttachments((cur) => cur.filter((_, k) => k !== i))}
          />
        </div>
      )}
      <div className="flex items-end gap-2">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={FILE_ACCEPT}
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={!onSendFile || isSendingFile || noteMode}
          className="mb-1 rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-zinc-800"
          aria-label="Anexar arquivo"
        >
          {isSendingFile ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Paperclip className="h-5 w-5" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setEmojiOpen((v) => !v)}
          className={`mb-1 rounded-lg p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
            emojiOpen
              ? 'text-primary'
              : 'text-zinc-400 hover:text-zinc-600'
          }`}
          aria-label="Inserir emoji"
        >
          <Smile className="h-5 w-5" />
        </button>
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          onInput={handleInput}
          onPaste={handlePaste}
          placeholder={noteMode ? 'Nota interna — só a equipe vê, o cliente NÃO recebe' : 'Digite uma mensagem...'}
          rows={1}
          className={`max-h-40 min-h-[40px] flex-1 resize-none rounded-xl border px-4 py-2.5 text-sm focus:outline-none focus:ring-1 dark:text-zinc-100 ${
            noteMode
              ? 'border-amber-400 bg-amber-50 placeholder:text-amber-700/70 focus:border-amber-500 focus:ring-amber-500 dark:border-amber-500/60 dark:bg-amber-500/10 dark:placeholder:text-amber-300/70'
              : 'border-zinc-200 bg-zinc-50 placeholder:text-zinc-400 focus:border-primary focus:ring-primary dark:border-zinc-700 dark:bg-zinc-900'
          }`}
        />
        {showMic ? (
          <button
            onClick={recorder.start}
            type="button"
            className="mb-1 rounded-lg bg-zinc-100 p-2.5 text-zinc-600 transition-colors hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
            aria-label="Gravar áudio"
          >
            <Mic className="h-5 w-5" />
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={(!text.trim() && (noteMode || pendingAttachments.length === 0)) || isSending}
            className={`mb-1 rounded-lg p-2.5 transition-colors disabled:opacity-50 ${
              noteMode
                ? 'bg-amber-500 text-white hover:bg-amber-600'
                : 'bg-primary text-primary-foreground hover:bg-primary/90'
            }`}
            aria-label={noteMode ? 'Salvar nota interna' : 'Enviar mensagem'}
          >
            {isSending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
          </button>
        )}
      </div>
      {recorder.error && (
        <p className="mt-1.5 text-xs text-red-500">{recorder.error}</p>
      )}
    </div>
  );
}
