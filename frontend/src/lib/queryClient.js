import { QueryClient } from '@tanstack/react-query';

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Don't hammer the API on auth/validation errors; retry network blips once.
        retry: (failureCount, error) => {
          const status = error?.status ?? 0;
          if (status >= 400 && status < 500) return false;
          return failureCount < 1;
        },
      },
    },
  });
}

export const queryKeys = {
  lists: ['lists'],
  words: (listId) => ['words', listId ?? 'all'],
  stats: ['stats'],
  due: (listId) => ['due', listId ?? 'all'],
  progress: ['progress'],
  leeches: ['leeches'],
  decks: ['decks'],
  quiz: (listId) => ['quiz', listId ?? 'all'],
};
