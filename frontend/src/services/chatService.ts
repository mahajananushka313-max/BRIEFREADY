import { apiRequest } from './api';

export interface ChatMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface ChatConversation {
  id: string;
  user_id: string;
  project_id: string | null;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface ChatResponse {
  conversation_id: string;
  reply: string;
  mode: string;
  messages: ChatMessage[];
}

export const chatService = {
  send: (message: string, projectId?: string, conversationId?: string) =>
    apiRequest<ChatResponse>('/chat', {
      method: 'POST',
      body: JSON.stringify({
        message,
        project_id: projectId || null,
        conversation_id: conversationId || null,
      }),
    }),
  listConversations: () => apiRequest<ChatConversation[]>('/chat/conversations'),
  getMessages: (conversationId: string) =>
    apiRequest<ChatMessage[]>(`/chat/conversations/${conversationId}`),
  deleteConversation: (conversationId: string) =>
    apiRequest<void>(`/chat/conversations/${conversationId}`, { method: 'DELETE' }),
};
