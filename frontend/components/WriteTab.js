// Staff write the facility's articles here. The tab is shown, and the server
// accepts the changes, only for people with the "write" page.
import React, { useCallback, useEffect, useState } from 'react';
import {
  CATEGORY_LABELS, AUDIENCE_LABELS, wrapperStyle, tableStyle, theadStyle, thStyle, tdStyle, toolbarStyle, inputStyle,
  primaryButtonStyle, buttonStyle, dangerButtonStyle, linkButtonStyle, mutedStyle, Loading, Empty, ErrorText, errorMessage, ArticleText
} from './ui';

const MAX_BODY = 40000;
const BLANK = { id: null, version: 0, title: '', body: '', category: 'procedure', audience: 'all', modules: [] };
const fieldStyle = { display: 'block', marginBottom: '8px', fontSize: '13px' };
const NoHelp = () => null;

const isDraft = value => value === null
  || (typeof value === 'object' && typeof value.title === 'string' && typeof value.body === 'string' && Array.isArray(value.modules));

function WriteTab({ coreApi }) {
  const { api, usePageState, useSortedRows, dates } = coreApi;
  const { SortHeader } = coreApi.ui;
  const HelpIcon = coreApi.ui.HelpIcon || NoHelp;
  const HelpTip = coreApi.ui.HelpTip || NoHelp;
  const tip = key => <HelpTip module="help" tab="write" tipKey={key} />;
  const [articles, setArticles] = useState(null);
  const [modules, setModules] = useState([]);
  const [draft, setDraft, resetDraft] = usePageState('help.write.draft', null, isDraft);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = usePageState('help.write.preview', false, value => typeof value === 'boolean');

  // Core caches the help; ask it to show a change at once.
  const changed = useCallback(() => coreApi.refreshHelp?.(), [coreApi]);

  const load = useCallback(() => api.get('/help/articles')
    .then(res => setArticles(res.data))
    .catch(err => { setArticles([]); setError(errorMessage(err)); }), [api]);

  useEffect(() => {
    load();
    api.get('/help/article-modules').then(res => setModules(res.data)).catch(err => setError(errorMessage(err)));
  }, [api, load]);

  const moduleLabel = id => modules.find(m => m.id === id)?.label || id;
  const table = useSortedRows(articles || [], {
    title: a => a.title,
    category: a => CATEGORY_LABELS[a.category],
    audience: a => AUDIENCE_LABELS[a.audience],
    modules: a => a.modules.map(moduleLabel),
    updated: { value: a => a.updated_at, type: 'date' }
  }, { rememberAs: 'help.write.table' });

  const set = patch => setDraft(prev => ({ ...prev, ...patch }));
  const toggleModule = id => set({
    modules: draft.modules.includes(id) ? draft.modules.filter(m => m !== id) : [...draft.modules, id]
  });

  const confirmReplace = () => !draft || window.confirm('Discard the article you are writing?');

  function startNew() {
    if (!confirmReplace()) return;
    setError('');
    setDraft({ ...BLANK });
  }

  function edit(id) {
    if (draft?.id === id || !confirmReplace()) return;
    setError('');
    api.get(`/help/articles/${id}`)
      .then(res => {
        const { title, body, category, audience, version, modules: tagged } = res.data;
        setDraft({ id, version, title, body, category, audience, modules: tagged });
      })
      .catch(err => setError(errorMessage(err)));
  }

  function save(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const request = draft.id ? api.put(`/help/articles/${draft.id}`, draft) : api.post('/help/articles', draft);
    request
      .then(() => { resetDraft(); changed(); return load(); })
      .catch(err => setError(errorMessage(err)))
      .finally(() => setSaving(false));
  }

  function remove(article) {
    if (!window.confirm(`Delete "${article.title}"? This cannot be undone.`)) return;
    setError('');
    api.delete(`/help/articles/${article.id}`)
      .then(() => { if (draft?.id === article.id) resetDraft(); changed(); return load(); })
      .catch(err => setError(errorMessage(err)));
  }

  if (articles === null) return <Loading />;

  return (
    <div>
      <div style={toolbarStyle}>
        <button type="button" style={primaryButtonStyle} onClick={startNew}>New article</button>
        <HelpIcon module="help" page="write" label="Writing articles" />
      </div>
      <ErrorText>{error}</ErrorText>

      {draft && (
        <form onSubmit={save} style={{ marginBottom: '16px' }}>
          <label style={fieldStyle}>Title {tip('title')}
            <input style={{ ...inputStyle, display: 'block', width: '100%' }} value={draft.title} maxLength={200} required
              onChange={e => set({ title: e.target.value })} />
          </label>
          <div style={toolbarStyle}>
            <label>Kind{' '}
              <select style={inputStyle} value={draft.category} onChange={e => set({ category: e.target.value })}>
                {Object.entries(CATEGORY_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            {tip('kind')}
            <label>Who may read it{' '}
              <select style={inputStyle} value={draft.audience} onChange={e => set({ audience: e.target.value })}>
                {Object.entries(AUDIENCE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            {tip('audience')}
          </div>
          <fieldset style={{ ...fieldStyle, border: '1px solid var(--line)', borderRadius: '4px' }}>
            <legend>Modules it is about (none means a general article) {tip('modules')}</legend>
            {[...modules, ...draft.modules.filter(id => !modules.some(m => m.id === id)).map(id => ({ id, label: id }))].map(m => (
              <label key={m.id} style={{ marginRight: '12px', whiteSpace: 'nowrap' }}>
                <input type="checkbox" checked={draft.modules.includes(m.id)} onChange={() => toggleModule(m.id)} /> {m.label}
              </label>
            ))}
          </fieldset>
          <label style={fieldStyle}>Text {tip('text')}
            <textarea style={{ ...inputStyle, display: 'block', width: '100%', minHeight: '260px', fontFamily: 'inherit' }}
              value={draft.body} maxLength={MAX_BODY} required onChange={e => set({ body: e.target.value })} />
          </label>
          <p style={mutedStyle}>
            Headings start with ##, list items with - or 1., bold is **like this**. {draft.body.length} of {MAX_BODY} characters.
            Your text is kept until you save or discard it.
          </p>
          {preview && (
            <div style={{ border: '1px solid var(--line)', borderRadius: '4px', padding: '8px 12px', marginBottom: '8px' }}>
              <ArticleText coreApi={coreApi} text={draft.body} />
            </div>
          )}
          <button type="submit" style={primaryButtonStyle} disabled={saving}>{saving ? 'Saving...' : 'Save article'}</button>{' '}
          <button type="button" style={buttonStyle} aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? 'Hide preview' : 'Preview'}</button>{' '}
          <button type="button" style={buttonStyle} disabled={saving} onClick={() => { if (confirmReplace()) resetDraft(); }}>Discard</button>
        </form>
      )}

      {articles.length === 0 ? <Empty>No articles yet.</Empty> : (
        <div style={wrapperStyle}>
          <table style={tableStyle}>
            <thead style={theadStyle}><tr>
              <SortHeader table={table} column="title" label="Title" style={thStyle}>Title</SortHeader>
              <SortHeader table={table} column="category" label="Kind" style={thStyle}>Kind</SortHeader>
              <SortHeader table={table} column="audience" label="Who may read" style={thStyle}>Who may read</SortHeader>
              <SortHeader table={table} column="modules" label="Modules" style={thStyle}>Modules</SortHeader>
              <SortHeader table={table} column="updated" label="Updated" style={thStyle}>Updated</SortHeader>
              <th style={thStyle}>Actions</th>
            </tr></thead>
            <tbody>
              {table.rows.map(a => (
                <tr key={a.id}>
                  <td style={tdStyle}><button type="button" style={linkButtonStyle} onClick={() => edit(a.id)}>{a.title}</button></td>
                  <td style={tdStyle}>{CATEGORY_LABELS[a.category]}</td>
                  <td style={tdStyle}>{AUDIENCE_LABELS[a.audience]}</td>
                  <td style={tdStyle}>{a.modules.map(moduleLabel).join(', ') || 'General'}</td>
                  <td style={tdStyle}>{dates.formatDateTime(a.updated_at)}</td>
                  <td style={tdStyle}><button type="button" style={dangerButtonStyle} onClick={() => remove(a)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
export default WriteTab;
