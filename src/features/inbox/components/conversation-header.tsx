'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { departmentsService } from '@/features/settings/services/departments.service';
import { toast } from 'sonner';
import {
  XCircle,
  RotateCcw,
  RefreshCw,
  MessageSquare,
  Instagram,
  Phone,
  Mail,
  Send,
  Activity,
  Search,
  Images,
  UserPlus,
} from 'lucide-react';
import { ConversationAiToggle } from './conversation-ai-toggle';
import { AssignmentPopover } from './assignment-popover';
import { AgentPinPopover } from './agent-pin-popover';
import { PipelinePopover } from './pipeline-popover';
import { CompleteContactDialog } from './complete-contact-dialog';
import { inboxService, type Conversation } from '../services/inbox.service';
import { contactDisplayName, contactDisplayTitle } from '@/lib/contact-display';

interface ConversationHeaderProps {
  conversation: Conversation;
  onUpdate: () => void;
  /** When provided, renders a toggle button for the agent-runs sidebar. */
  onToggleAgentLogs?: () => void;
  agentLogsOpen?: boolean;
  /** Abre o painel lateral (Buscar / Arquivos e mídias). */
  onOpenPanel?: (mode: 'search' | 'media') => void;
  panelMode?: 'search' | 'media' | null;
}

function ChannelBadge({ type, name }: { type: string; name: string }) {
  const t = type.toUpperCase();
  const isWhats = t.includes('WHATSAPP') || t.includes('ZAPPFY');
  const isInsta = t.includes('INSTAGRAM');
  const isTelegram = t.includes('TELEGRAM');
  const isEmail = t.includes('EMAIL') || t.includes('MAIL');
  const isSms = t.includes('SMS');

  let Icon = MessageSquare;
  let label = 'Chat';
  let cls =
    'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300';

  if (isWhats) {
    Icon = Phone;
    label = 'WhatsApp';
    cls = 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400';
  } else if (isInsta) {
    Icon = Instagram;
    label = 'Instagram';
    cls = 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400';
  } else if (isTelegram) {
    Icon = Send;
    label = 'Telegram';
    cls = 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400';
  } else if (isEmail) {
    Icon = Mail;
    label = 'Email';
    cls = 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
  } else if (isSms) {
    Icon = MessageSquare;
    label = 'SMS';
    cls = 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400';
  }

  return (
    <span
      title={name}
      className={`mt-1 inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${cls}`}
    >
      <Icon className="h-3 w-3" />
      {label}
      <span className="font-normal normal-case opacity-70">· {name}</span>
    </span>
  );
}

function HeaderAvatar({ name, avatarUrl }: { name: string | null; avatarUrl: string | null }) {
  const [failed, setFailed] = useState(false);
  const initials = name?.slice(0, 2).toUpperCase() || '??';
  if (avatarUrl && !failed) {
    return (
      <img
        src={avatarUrl}
        alt={name || 'avatar'}
        onError={() => setFailed(true)}
        className="h-10 w-10 shrink-0 rounded-full bg-zinc-100 object-cover dark:bg-zinc-800"
      />
    );
  }
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-sm font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
      {initials}
    </div>
  );
}

export function ConversationHeader({
  conversation,
  onUpdate,
  onToggleAgentLogs,
  onOpenPanel,
  panelMode,
  agentLogsOpen,
}: ConversationHeaderProps) {
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const result = await inboxService.syncConversation(conversation.id);
      await Promise.all([
        queryClient.refetchQueries({ queryKey: ['messages', conversation.id] }),
        queryClient.refetchQueries({ queryKey: ['conversations'] }),
      ]);
      if (result.imported > 0) {
        toast.success(
          `${result.imported} ${result.imported === 1 ? 'mensagem nova' : 'mensagens novas'} sincronizada${result.imported === 1 ? '' : 's'}`,
        );
      } else {
        toast.success('Tudo em dia — nenhuma mensagem nova');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao sincronizar');
    } finally {
      setIsSyncing(false);
    }
  };
  const handleAction = async (action: () => Promise<any>, successMsg: string) => {
    setIsLoading(true);
    try {
      await action();
      toast.success(successMsg);
      onUpdate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro');
    } finally {
      setIsLoading(false);
    }
  };
  const [cadastroOpen, setCadastroOpen] = useState(false);

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2 border-b border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex min-w-0 items-center gap-3">
        <HeaderAvatar
          name={contactDisplayName(conversation.contact)}
          avatarUrl={conversation.contact.avatarUrl}
        />
        <div className="flex min-w-0 flex-col">
          <div className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {contactDisplayTitle(conversation.contact)}
          </div>
          {conversation.contact.phone &&
            contactDisplayName(conversation.contact) !== conversation.contact.phone && (
              <div className="text-xs text-zinc-500">{conversation.contact.phone}</div>
            )}
          <ChannelBadge
            type={conversation.channel.type}
            name={conversation.channel.name}
          />
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => setCadastroOpen(true)}
          title="Completar cadastro do cliente"
          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <UserPlus className="h-3.5 w-3.5" /> Cadastro
        </button>
        <AgentPinPopover conversation={conversation} onChanged={onUpdate} />
        <ConversationAiToggle
          conversation={conversation}
          disabled={isLoading}
          onChange={async (next) => {
            await handleAction(
              () => inboxService.toggleAi(conversation.id, next),
              next === null
                ? 'IA voltou pro padrão (segue config global)'
                : next
                  ? 'IA forçada nesta conversa (sobrepõe global)'
                  : 'IA pausada nesta conversa',
            );
          }}
          onEngage={async () => {
            await handleAction(async () => {
              const result = await inboxService.engageAi(conversation.id);
              if (!result.engaged) {
                throw new Error(
                  result.reason
                    ? `IA não pôde engajar: ${result.reason}`
                    : 'Não foi possível engajar a IA',
                );
              }
              return result;
            }, 'IA engajada — vai responder em segundos');
          }}
        />
        <button
          onClick={handleSync}
          disabled={isSyncing}
          title="Sincronizar mensagens"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
        </button>
        {onOpenPanel && (
          <>
            <button
              onClick={() => onOpenPanel('search')}
              title="Buscar na conversa"
              aria-label="Buscar na conversa"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                panelMode === 'search'
                  ? 'bg-primary/10 text-primary dark:bg-primary/15'
                  : 'text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300'
              }`}
            >
              <Search className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => onOpenPanel('media')}
              title="Arquivos e mídias"
              aria-label="Arquivos e mídias"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                panelMode === 'media'
                  ? 'bg-primary/10 text-primary dark:bg-primary/15'
                  : 'text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300'
              }`}
            >
              <Images className="h-3.5 w-3.5" />
            </button>
          </>
        )}
        {onToggleAgentLogs && (
          <button
            onClick={onToggleAgentLogs}
            title={agentLogsOpen ? 'Fechar logs do agente' : 'Abrir logs do agente'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
              agentLogsOpen
                ? 'bg-primary/10 text-primary dark:bg-primary/15'
                : 'text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
          </button>
        )}
        {conversation.status !== 'CLOSED' && (
          <AssignmentPopover
            conversation={conversation}
            onChanged={onUpdate}
          />
        )}
        {conversation.status !== 'CLOSED' && (
          <DepartmentPicker conversation={conversation} onChanged={onUpdate} />
        )}
        <PipelinePopover conversation={conversation} onChanged={onUpdate} />
        {conversation.status !== 'CLOSED' && (
          <button
            onClick={() =>
              handleAction(
                () => inboxService.closeConversation(conversation.id),
                'Conversa encerrada',
              )
            }
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-red-50 hover:text-red-600 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-red-900/20 dark:hover:text-red-400"
          >
            <XCircle className="h-3.5 w-3.5" />
            Encerrar
          </button>
        )}
        {conversation.status === 'CLOSED' && (
          <button
            onClick={() =>
              handleAction(
                () => inboxService.reopenConversation(conversation.id),
                'Conversa reaberta',
              )
            }
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reabrir
          </button>
        )}
      </div>
      {cadastroOpen && (
        <CompleteContactDialog
          contactId={conversation.contact.id}
          open={cadastroOpen}
          onClose={() => setCadastroOpen(false)}
          onUpdated={onUpdate}
        />
      )}
    </div>
  );
}

// Seletor de setor (department) — move a conversa pra um setor.
function DepartmentPicker({
  conversation,
  onChanged,
}: {
  conversation: Conversation;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: () => departmentsService.list(),
  });
  if (departments.length === 0) return null;

  const onPick = async (id: string) => {
    if (!id || id === conversation.department?.id) return;
    setBusy(true);
    try {
      await inboxService.setDepartment(conversation.id, id);
      const dep = departments.find((d) => d.id === id);
      toast.success(`Movida para ${dep?.name ?? 'setor'}`);
      onChanged();
    } catch {
      toast.error('Não foi possível mover de setor');
    } finally {
      setBusy(false);
    }
  };

  return (
    <select
      value={conversation.department?.id ?? ''}
      disabled={busy}
      onChange={(e) => onPick(e.target.value)}
      title="Mover para setor"
      className="rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-xs font-medium text-zinc-600 outline-none hover:bg-zinc-100 focus:border-primary/40 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
    >
      <option value="" disabled>
        🗂️ Setor…
      </option>
      {departments.map((d) => (
        <option key={d.id} value={d.id}>
          {d.name}
        </option>
      ))}
    </select>
  );
}
