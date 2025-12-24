import { useOriginalQuery } from '../hooks/useOriginalQuery';

export interface Email {
  id: string;
  subject: string;
  body: string;
  sender: string;
  recipient: string;
  date: string;
  category: 'unspecified';
  tone: 'unspecified';
}

interface CallbackResponse {
  emails: {
    id: string;
    subject: string;
    body: string;
    sender: string;
    recipient: string;
    date: string;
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
  };
};
