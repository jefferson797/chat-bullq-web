'use client';

import { useState } from 'react';
import { Loader2, RefreshCw, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { inboxService, type Message } from '../services/inbox.service';

/**
 * Mensagem que chegou do WhatsApp sem abrir (comum na 1ª mensagem de contato
 * novo). O sistema já pede uma cópia ao celular sozinho, várias vezes; quando
 * ela chega, esta bolha vira a mensagem normal. O botão força um pedido agora.
 */
export function UndecryptableBubble({ msg, time }: { msg: Message; time: string }) {
  const [busy, setBusy] = useState(false);
  const expired = !!msg.metadata?.reloadExpired;

  const retry = async () => {
    setBusy(true);
    try {
      const { result } = await inboxService.reloadMessage(msg.id);
      if (result === 'already_recovered') {
        toast.success('Essa mensagem já foi recuperada.');
      } else if (result === 'expired') {
        toast.warning('Passou do prazo do WhatsApp (7 dias) — não dá mais pra recuperar.');
      } else if (result === 'requested') {
        toast.info('Pedido enviado ao celular. Se ele tiver a mensagem, ela aparece aqui em instantes.');
      } else {
        toast.error('Não consegui pedir agora. Tente de novo em alguns minutos.');
      }
    } catch {
      toast.error('Não consegui pedir agora. Tente de novo em alguns minutos.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl rounded-bl-md border border-dashed border-zinc-300 bg-zinc-50 px-4 py-2.5 text-sm text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800/40 dark:text-zinc-300">
      <p className="flex items-start gap-2">
        <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
        <span>
          {expired
            ? 'Esta mensagem não abriu no WhatsApp e passou do prazo de recuperação.'
            : 'Esta mensagem não abriu no WhatsApp. Já pedimos uma cópia ao celular — ela aparece aqui sozinha quando chegar.'}
        </span>
      </p>
      <div className="mt-2 flex items-center gap-3">
        {!expired && (
          <button
            type="button"
            onClick={retry}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-zinc-700 shadow-sm ring-1 ring-zinc-200 hover:bg-zinc-100 disabled:opacity-60 dark:bg-zinc-800 dark:text-zinc-200 dark:ring-zinc-700 dark:hover:bg-zinc-700"
          >
            {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
            Tentar de novo
          </button>
        )}
        <span className="ml-auto text-[10px] text-zinc-400">{time}</span>
      </div>
    </div>
  );
}
