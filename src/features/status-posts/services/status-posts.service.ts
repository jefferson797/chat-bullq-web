import { api } from '@/lib/api';

export type StatusPostType = 'TEXT' | 'IMAGE' | 'VIDEO';

export interface StatusPost {
  id: string;
  channelId: string;
  channel?: { id: string; name: string } | null;
  createdByName: string | null;
  type: StatusPostType;
  text: string | null;
  mediaUrl: string | null;
  backgroundColor: number | null;
  font: number | null;
  maxRecipients: number | null;
  status: 'SENT' | 'FAILED';
  error: string | null;
  createdAt: string;
  /** Retorno do envio (Uazapi). */
  sendInfo?: {
    privacyType?: string | null;
    audienceCount?: number | null;
    selectedCount?: number | null;
    contactsInStore?: number | null;
    partialSend?: boolean | null;
  } | null;
  /** Quantas pessoas responderam ao story. */
  replyCount?: number;
}

export interface StatusChannel {
  id: string;
  name: string;
}

export interface CreateStatusPostPayload {
  channelId: string;
  type: StatusPostType;
  text?: string;
  mediaUrl?: string;
  backgroundColor?: number;
  font?: number;
  maxRecipients?: number;
}

export const statusPostsService = {
  async channels(): Promise<StatusChannel[]> {
    const { data } = await api.get('/status-posts/channels');
    return data.data;
  },
  async list(): Promise<StatusPost[]> {
    const { data } = await api.get('/status-posts');
    return data.data;
  },
  async create(payload: CreateStatusPostPayload): Promise<StatusPost> {
    const { data } = await api.post('/status-posts', payload, { timeout: 120000 });
    return data.data;
  },
};

/** Índice 1-19 da Uazapi → cor aproximada pra prévia. */
export const STATUS_COLORS: Record<number, string> = {
  1: '#c5e1a5',
  2: '#fff59d',
  3: '#ffb300',
  4: '#43a047',
  5: '#5d7a3a',
  6: '#a5d6a7',
  7: '#26c6da',
  8: '#1e40af',
  9: '#90a4ae',
  10: '#d1c4e9',
  11: '#ba68c8',
  12: '#5e35b1',
  13: '#ad1457',
  14: '#f8bbd0',
  15: '#ff8a80',
  16: '#a1887f',
  17: '#cfd8dc',
  18: '#757575',
  19: '#37474f',
};

export const STATUS_FONTS: { value: number; label: string }[] = [
  { value: 0, label: 'Padrão' },
  { value: 1, label: 'Serifada' },
  { value: 2, label: 'Máquina' },
  { value: 6, label: 'Manuscrita' },
  { value: 7, label: 'Arredondada' },
  { value: 8, label: 'Condensada' },
  { value: 9, label: 'Clássica' },
  { value: 10, label: 'Destaque' },
];
