import { api } from '@/lib/api';

export interface QuickReplyAttachment {
  type: 'IMAGE' | 'VIDEO' | 'DOCUMENT';
  url: string;
  mimeType?: string;
  fileName?: string;
  size?: number;
}

export interface QuickReply {
  id: string;
  organizationId: string;
  shortcut: string;
  title: string;
  content: string;
  attachments?: QuickReplyAttachment[];
  createdAt?: string;
  updatedAt?: string;
}

export const quickRepliesService = {
  async list(): Promise<QuickReply[]> {
    const { data } = await api.get('/quick-replies');
    return data.data;
  },
  async create(payload: { shortcut: string; title: string; content: string; attachments?: QuickReplyAttachment[] }): Promise<QuickReply> {
    const { data } = await api.post('/quick-replies', payload);
    return data.data;
  },
  async update(
    id: string,
    payload: { shortcut?: string; title?: string; content?: string; attachments?: QuickReplyAttachment[] },
  ): Promise<QuickReply> {
    const { data } = await api.patch(`/quick-replies/${id}`, payload);
    return data.data;
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/quick-replies/${id}`);
  },
};
