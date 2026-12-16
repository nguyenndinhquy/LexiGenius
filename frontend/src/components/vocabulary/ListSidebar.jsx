import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { vocabularyApi } from '../../api';
import { useI18n } from '../../i18n';
import { downloadResponse } from '../../lib/format';
import {
  useCreateList,
  useDecks,
  useDeleteList,
  useInvalidateVocabulary,
} from '../../hooks/queries';
import { useApiErrorToast } from '../../hooks/useApiError';
import { useToast } from '../ui/Toast';
import Icon from '../Icon';

const itemClass = (active) =>
  `flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left ${
    active ? 'bg-line/60 text-fg' : 'text-muted hover:bg-line/40 hover:text-fg'
  }`;

const NewListForm = ({ onDone }) => {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const createList = useCreateList();
  const showError = useApiErrorToast();

  const submit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    createList.mutate(
      { name: name.trim(), description: description.trim() },
      { onSuccess: (list) => onDone(list), onError: (err) => showError(err) }
    );
  };

  return (
    <form onSubmit={submit} className="space-y-2 rounded-md border border-line bg-surface p-2.5">
      <label className="sr-only" htmlFor="new-list-name">
        {t('lists.name')}
      </label>
      <input
        id="new-list-name"
        required
        autoFocus
        placeholder={t('lists.name')}
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="input"
      />
      <label className="sr-only" htmlFor="new-list-desc">
        {t('lists.description')}
      </label>
      <input
        id="new-list-desc"
        placeholder={t('lists.description')}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        className="input"
      />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => onDone(null)} className="btn text-muted hover:text-fg">
          {t('common.cancel')}
        </button>
        <button type="submit" disabled={createList.isPending} className="btn-primary">
          {t('common.create')}
        </button>
      </div>
    </form>
  );
};

const SampleDecks = ({ onImported }) => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const { data: decks = [], isLoading } = useDecks(open);
  const [importing, setImporting] = useState(null);
  const invalidate = useInvalidateVocabulary();
  const toast = useToast();
  const showError = useApiErrorToast();

  const importDeck = async (deck) => {
    setImporting(deck.slug);
    try {
      const res = await vocabularyApi.importDeck(deck.slug);
      await invalidate();
      toast.success(t('decks.imported', { name: deck.name, count: res.list.word_count }));
      onImported(res.list);
    } catch (err) {
      showError(err);
    } finally {
      setImporting(null);
    }
  };

  return (
    <div className="border-t border-line pt-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between text-xs uppercase tracking-wide text-muted hover:text-fg"
      >
        {t('decks.title')}
        <Icon
          name="chevron"
          className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <ul className="mt-2 space-y-2">
          {isLoading && <li className="text-muted">{t('common.loading')}</li>}
          {decks.map((deck) => (
            <li key={deck.slug} className="rounded-md border border-line p-2.5">
              <div className="font-medium">{deck.name}</div>
              <p className="mt-0.5 text-xs text-muted">
                {t('decks.wordCount', { count: deck.word_count })}
              </p>
              <button
                type="button"
                disabled={importing !== null}
                onClick={() => importDeck(deck)}
                className="mt-2 text-xs font-medium text-accent hover:underline disabled:opacity-40"
              >
                {importing === deck.slug ? t('common.working') : t('decks.add')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const ListTools = ({ list, onDeleted }) => {
  const { t } = useI18n();
  const fileInput = useRef(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const deleteList = useDeleteList();
  const invalidate = useInvalidateVocabulary();
  const toast = useToast();
  const showError = useApiErrorToast();

  const exportAs = async (format) => {
    setBusy(true);
    try {
      const res = await vocabularyApi.exportList(list.id, format);
      await downloadResponse(res, `${list.name}.${format}`);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const importFile = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const res = await vocabularyApi.importFile(list.id, file);
      await invalidate();
      toast.success(t('import.done', { created: res.created, skipped: res.skipped }));
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const remove = () =>
    deleteList.mutate(list.id, {
      onSuccess: () => {
        toast.show(t('lists.deleted', { name: list.name }));
        onDeleted();
      },
      onError: (err) => showError(err),
    });

  return (
    <div className="space-y-2 border-t border-line pt-3">
      <div className="text-xs uppercase tracking-wide text-muted">{t('lists.tools')}</div>
      <input
        ref={fileInput}
        type="file"
        accept=".csv,.tsv,.txt,.apkg"
        className="sr-only"
        id="import-file"
        onChange={(e) => importFile(e.target.files?.[0])}
      />
      <label
        htmlFor="import-file"
        className={`btn-ghost w-full ${busy ? 'pointer-events-none opacity-40' : ''}`}
      >
        <Icon name="upload" /> {t('import.button')}
      </label>
      <p className="text-[11px] text-muted">{t('import.hint')}</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={busy} onClick={() => exportAs('csv')} className="btn-ghost">
          <Icon name="download" /> CSV
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => exportAs('apkg')}
          className="btn-ghost"
        >
          <Icon name="download" /> Anki
        </button>
      </div>
      {confirmDelete ? (
        <div className="flex items-center justify-between gap-2 text-xs">
          <span>{t('lists.confirmDelete')}</span>
          <span className="flex gap-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="text-muted hover:text-fg"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={remove}
              className="font-medium text-danger hover:underline"
            >
              {t('common.delete')}
            </button>
          </span>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="flex items-center gap-1.5 text-xs text-muted hover:text-danger"
        >
          <Icon name="trash" className="h-3.5 w-3.5" /> {t('lists.delete')}
        </button>
      )}
    </div>
  );
};

const ListSidebar = ({ lists, selectedId, onSelect }) => {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const total = lists.reduce((sum, l) => sum + (l.word_count || 0), 0);
  const selected = lists.find((l) => String(l.id) === String(selectedId));

  return (
    <aside className="space-y-4" aria-label={t('lists.title')}>
      <div className="flex items-center justify-between">
        <h2 className="text-xs uppercase tracking-wide text-muted">{t('lists.title')}</h2>
        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          aria-label={t('lists.new')}
          className="flex h-6 w-6 items-center justify-center rounded-md text-muted hover:bg-line/50 hover:text-fg"
        >
          <Icon name="plus" />
        </button>
      </div>

      {creating && (
        <NewListForm
          onDone={(list) => {
            setCreating(false);
            if (list) onSelect(list.id);
          }}
        />
      )}

      <nav>
        <ul className="space-y-0.5">
          <li>
            <button
              type="button"
              aria-current={!selectedId ? 'page' : undefined}
              onClick={() => onSelect(null)}
              className={itemClass(!selectedId)}
            >
              <span>{t('lists.all')}</span>
              <span className="text-xs tabular-nums">{total}</span>
            </button>
          </li>
          {lists.map((list) => {
            const active = String(list.id) === String(selectedId);
            return (
              <li key={list.id}>
                <button
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onSelect(list.id)}
                  className={itemClass(active)}
                  title={list.description || list.name}
                >
                  <span className="truncate">{list.name}</span>
                  <span className="text-xs tabular-nums">{list.word_count}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {selected && (
        <>
          <button
            type="button"
            onClick={() => navigate(`/flashcards?list=${selected.id}`)}
            className="btn-primary w-full"
          >
            {t('lists.reviewThis')}
          </button>
          <ListTools key={selected.id} list={selected} onDeleted={() => onSelect(null)} />
        </>
      )}

      <SampleDecks onImported={(list) => onSelect(list.id)} />
    </aside>
  );
};

export default ListSidebar;
