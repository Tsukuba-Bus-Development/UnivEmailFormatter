import { useOriginalQuery } from '../hooks/useOriginalQuery';

export interface EmailMetadata {
  other_name: string;
  other_relationship: string;
  opening: string;
  closing: string;
  summary: string;
  should_reply: string | null;
  should_reply_contents?: {
    points?: string[];
    questions_to_answer?: string[];
    actions_to_mention?: string[];
    tone?: string;
  } | null;
}

export interface Email {
  id: string;
  subject: string;
  body: string;
  sender: string;
  recipient: string;
  date: string;
  is_from_me?: boolean;
  category: 'unspecified';
  tone: 'unspecified';
  metadata?: EmailMetadata;
}

interface CallbackResponse {
  emails: {
    id: string;
    subject: string;
    body: string;
    sender: string;
    recipient: string;
    date: string;
    is_from_me?: boolean;
    metadata?: EmailMetadata;
  }[];
}

export const useGetEmails = () => {
  const result = useOriginalQuery().get<CallbackResponse>(
    ['google', 'emails'],
    '/api/v1/user/google/email'
  );
  const emails = (result.data?.emails ?? []).map(email => ({
    ...email,
    category: 'unspecified' as const,
    tone: 'unspecified' as const,
  }));
  return {
    emails,
    isLoading: result.isLoading,
    isError: result.isError,
    refetch: result.refetch,
  };
};
