// Shared parts of the two CryoEM reference sections.
import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from './ui';

// Loads a list and saves or deletes its entries; `draft` is the form being
// filled in, kept in page state until saved or cancelled.
export function useEntries(coreApi, path, draftKey, isDraft, onChanged) {
  const { api, usePageState } = coreApi;
  const [rows, setRows] = useState(null);
  const [draft, setDraft, resetDraft] = usePageState(draftKey, null, isDraft);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => api.get(path)
    .then(res => setRows(res.data))
    .catch(err => { setRows([]); setError(errorMessage(err)); }), [api, path]);
  useEffect(() => { load(); }, [load]);

  const mayReplace = () => !draft || window.confirm('Discard the entry you are filling in?');

  return {
    rows, draft, error, saving, load,
    set: patch => setDraft(prev => ({ ...prev, ...patch })),
    open(next) {
      if ((draft && next.id !== null && draft.id === next.id) || !mayReplace()) return;
      setError('');
      setDraft(next);
    },
    cancel() { if (mayReplace()) { setError(''); resetDraft(); } },
    save(event) {
      event.preventDefault();
      setSaving(true);
      setError('');
      const request = draft.id ? api.put(`${path}/${draft.id}`, draft) : api.post(path, draft);
      request
        .then(() => { resetDraft(); onChanged?.(); return load(); })
        .catch(err => setError(errorMessage(err)))
        .finally(() => setSaving(false));
    },
    remove(id, question) {
      if (!window.confirm(question)) return;
      setError('');
      api.delete(`${path}/${id}`)
        .then(() => { if (draft?.id === id) resetDraft(); onChanged?.(); return load(); })
        .catch(err => setError(errorMessage(err)));
    }
  };
}
