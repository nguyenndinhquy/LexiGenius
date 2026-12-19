import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi, readingApi, reviewApi, vocabularyApi } from '../api';
import { queryKeys } from '../lib/queryClient';

export function useLists() {
  return useQuery({
    queryKey: queryKeys.lists,
    queryFn: async () => (await vocabularyApi.getLists())?.lists || [],
  });
}

export function useWords(listId) {
  return useQuery({
    queryKey: queryKeys.words(listId),
    queryFn: async () => {
      const res = listId
        ? await vocabularyApi.getListWords(listId)
        : await vocabularyApi.getAllWords();
      return { words: res?.words || [], total: res?.pagination?.total ?? res?.words?.length ?? 0 };
    },
  });
}

export function useStats() {
  return useQuery({
    queryKey: queryKeys.stats,
    queryFn: async () => (await vocabularyApi.getStats())?.stats || null,
  });
}

export function useProgress() {
  return useQuery({
    queryKey: queryKeys.progress,
    queryFn: async () => (await reviewApi.getProgress())?.stats || null,
  });
}

export function useLeeches() {
  return useQuery({
    queryKey: queryKeys.leeches,
    queryFn: async () => (await reviewApi.getLeeches()) || { reviews: [], threshold: 8 },
  });
}

export function useDecks(enabled = true) {
  return useQuery({
    queryKey: queryKeys.decks,
    queryFn: async () => (await vocabularyApi.getDecks())?.decks || [],
    staleTime: Infinity,
    enabled,
  });
}

export function useFacets(listId) {
  return useQuery({
    queryKey: queryKeys.facets(listId),
    queryFn: () => vocabularyApi.getFacets({ list_id: listId }),
  });
}

export function useRelated(wordId) {
  return useQuery({
    queryKey: queryKeys.related(wordId),
    queryFn: () => vocabularyApi.getRelated(wordId),
  });
}

/** Real articles using the words; the server caches searches for a day. */
export function useArticles(params) {
  return useQuery({
    queryKey: queryKeys.articles(params),
    queryFn: () => readingApi.articles(params),
    staleTime: 10 * 60_000,
  });
}

/** Invalidate everything derived from words/reviews after a change. */
export function useInvalidateVocabulary() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      ['lists', 'words', 'stats', 'due', 'progress', 'leeches', 'quiz', 'facets', 'related'].map(
        (key) => queryClient.invalidateQueries({ queryKey: [key] })
      )
    );
}

export function useCreateList() {
  const invalidate = useInvalidateVocabulary();
  return useMutation({
    mutationFn: (payload) => vocabularyApi.createList(payload).then((res) => res.list),
    onSuccess: invalidate,
  });
}

export function useDeleteList() {
  const invalidate = useInvalidateVocabulary();
  return useMutation({
    mutationFn: (listId) => vocabularyApi.deleteList(listId),
    onSuccess: invalidate,
  });
}

export function useCreateWord() {
  const invalidate = useInvalidateVocabulary();
  return useMutation({
    mutationFn: ({ listId, payload }) =>
      vocabularyApi.createWord(listId, payload).then((res) => res.word),
    onSuccess: invalidate,
  });
}

export function useBulkCreateWords() {
  const invalidate = useInvalidateVocabulary();
  return useMutation({
    mutationFn: ({ listId, words }) => vocabularyApi.bulkCreateWords(listId, words),
    onSuccess: invalidate,
  });
}

/** Optimistic word patch (favorite / learned) across every cached word list. */
export function useUpdateWord() {
  const queryClient = useQueryClient();
  const patchCaches = (wordId, updater) => {
    queryClient.setQueriesData({ queryKey: ['words'] }, (old) =>
      old ? { ...old, words: old.words.map((w) => (w.id === wordId ? updater(w) : w)) } : old
    );
  };
  return useMutation({
    mutationFn: ({ word, patch }) =>
      vocabularyApi.updateWord(word.id, patch).then((res) => res.word),
    onMutate: async ({ word, patch }) => {
      await queryClient.cancelQueries({ queryKey: ['words'] });
      patchCaches(word.id, (w) => ({ ...w, ...patch }));
      return { previous: word };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) patchCaches(context.previous.id, () => context.previous);
    },
    onSuccess: (updated) => patchCaches(updated.id, (w) => ({ ...w, ...updated })),
    onSettled: (_data, _err, { patch }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.stats });
      // Level, topic and links change how words are grouped.
      const regroups = ['level', 'topic', 'word_family', 'synonyms', 'antonyms'];
      if (regroups.some((key) => key in patch)) {
        queryClient.invalidateQueries({ queryKey: ['facets'] });
        queryClient.invalidateQueries({ queryKey: ['related'] });
      }
    },
  });
}

export function useDeleteWord() {
  const invalidate = useInvalidateVocabulary();
  return useMutation({
    mutationFn: (wordId) => vocabularyApi.deleteWord(wordId),
    onSettled: invalidate,
  });
}

/** Whether the server offers the demo account, and its credentials. */
export function useDemoInfo() {
  return useQuery({ queryKey: queryKeys.demo, queryFn: authApi.demoInfo, staleTime: Infinity });
}
