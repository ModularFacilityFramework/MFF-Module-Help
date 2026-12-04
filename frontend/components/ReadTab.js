// The central help page: one search over all help (core's help pages and the
// staff-written articles), an index per module, and the article itself with its
// feedback buttons. Help pages open in core's help panel.
import React, { useEffect, useState } from 'react';
import HelpPages from './HelpPages';
import PageFeedback from './PageFeedback';
import {
  CATEGORY_LABELS, wrapperStyle, tableStyle, theadStyle, thStyle, tdStyle, toolbarStyle, inputStyle, buttonStyle,
  linkButtonStyle, mutedStyle, Loading, Empty, ErrorText, errorMessage, ArticleText, GENERAL
} from './ui';

const ALL = '';
const NoHelp = () => null;
const isArticleId = value => value === null || Number.isInteger(value);
const isText = value => typeof value === 'string';

function Article({ coreApi, id, moduleLabel, onClose, onGone }) {
  const { api, dates } = coreApi;
  const [article, setArticle] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    setArticle(null);
    setError('');
    api.get(`/help/articles/${id}`)
      .then(res => live && setArticle(res.data))
      .catch(err => {
        if (!live) return;
        if (err.response?.status === 404) onGone(); else setError(errorMessage(err));
      });
    return () => { live = false; };
  }, [api, id, onGone]);

  return (
    <div>
      <button type="button" style={buttonStyle} onClick={onClose}>Back to the list</button>
      <ErrorText>{error}</ErrorText>
      {!article && !error && <Loading />}
      {article && (
        <article>
          <h2 style={{ fontSize: '16px', marginBottom: '4px' }}>{article.title}</h2>
          <p style={mutedStyle}>
            {CATEGORY_LABELS[article.category]} · {article.modules.map(moduleLabel).join(', ') || 'General'} · Updated {dates.formatDate(article.updated_at)}
            {article.audience === 'staff' && ' · Staff only'}
          </p>
          <ArticleText coreApi={coreApi} text={article.body} />
          <PageFeedback coreApi={coreApi} module="help" page={`article-${article.id}`} />
        </article>
      )}
    </div>
  );
}

function ReadTab({ coreApi }) {
  const { api, usePageState, useSortedRows, dates } = coreApi;
  const { SortHeader } = coreApi.ui;
  const HelpIcon = coreApi.ui.HelpIcon || NoHelp;
  const HelpTip = coreApi.ui.HelpTip || NoHelp;
  const [search, setSearch] = usePageState('help.read.search', '', isText);
  const [moduleId, setModuleId] = usePageState('help.read.module', ALL, isText);
  const [openId, setOpenId] = usePageState('help.read.article', null, isArticleId);
  const [articles, setArticles] = useState(null); // everything, for the index
  const [found, setFound] = useState(null); // ids matching the search
  const [names, setNames] = useState({});
  const [helpModules, setHelpModules] = useState([]); // modules with help pages
  const [error, setError] = useState('');

  // Reload when coming back from an article, so the list is current.
  useEffect(() => {
    if (openId !== null) return;
    api.get('/help/articles')
      .then(res => setArticles(res.data))
      .catch(err => { setArticles([]); setError(errorMessage(err)); });
  }, [api, openId]);

  useEffect(() => {
    api.get('/help/article-modules')
      .then(res => setNames(Object.fromEntries(res.data.map(m => [m.id, m.label]))))
      .catch(() => {}); // tags then show as module ids
  }, [api]);

  useEffect(() => {
    api.get('/user-help')
      .then(res => setHelpModules(res.data.modules))
      .catch(() => {}); // an older core has no help pages to list
  }, [api]);

  useEffect(() => {
    if (!search.trim()) { setFound(null); return undefined; }
    let live = true;
    const wait = setTimeout(() => {
      api.get('/help/articles', { params: { q: search } })
        .then(res => live && setFound(new Set(res.data.map(a => a.id))))
        .catch(err => live && setError(errorMessage(err)));
    }, 300);
    return () => { live = false; clearTimeout(wait); };
  }, [api, search]);

  const moduleLabel = id => (id === GENERAL ? 'General' : names[id] || id);
  // An article with no module is general, as one tagged "core" is.
  const inModule = (a, id) => id === ALL || a.modules.includes(id) || (id === GENERAL && a.modules.length === 0);
  const index = [
    { id: ALL, label: 'Everything' },
    { id: GENERAL, label: 'General' },
    ...[...new Set([...helpModules, ...(articles || []).flatMap(a => a.modules)])]
      .filter(id => id !== GENERAL)
      .map(id => ({ id, label: moduleLabel(id) }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base', numeric: true }))
  ];
  // A remembered module that is no longer listed falls back to everything.
  const current = index.some(m => m.id === moduleId) ? moduleId : ALL;
  const shown = (articles || []).filter(a => inModule(a, current) && (!search.trim() || !found || found.has(a.id)));

  const table = useSortedRows(shown, {
    title: a => a.title,
    category: a => CATEGORY_LABELS[a.category],
    modules: a => a.modules.map(moduleLabel),
    updated: { value: a => a.updated_at, type: 'date' }
  }, { rememberAs: 'help.read.table' });

  const [onGone] = useState(() => () => setOpenId(null));

  if (openId !== null) {
    return <Article coreApi={coreApi} id={openId} moduleLabel={moduleLabel} onClose={() => setOpenId(null)} onGone={onGone} />;
  }
  if (articles === null) return <Loading />;

  const header = (column, label) => <SortHeader table={table} column={column} label={label} style={thStyle}>{label}</SortHeader>;
  return (
    <div>
      <div style={toolbarStyle}>
        <input type="search" style={{ ...inputStyle, width: '24em', maxWidth: '100%' }} aria-label="Search all help"
          placeholder="Search all help" value={search} onChange={e => setSearch(e.target.value)} />
        <HelpTip module="help" tab="read" tipKey="search" />
        <HelpIcon module="help" page="read" label="Finding help" />
      </div>
      <ErrorText>{error}</ErrorText>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'flex-start' }}>
        <nav aria-label="Index by module" style={{ minWidth: '11em' }}>
          {index.map(m => (
            <button type="button" key={m.id} aria-current={m.id === current} onClick={() => setModuleId(m.id)}
              style={{ ...linkButtonStyle, display: 'block', padding: '4px 8px', width: '100%', fontWeight: m.id === current ? 600 : 'normal' }}>
              {m.label}
            </button>
          ))}
        </nav>
        <div style={{ flex: 1, minWidth: '20em' }}>
          <HelpPages coreApi={coreApi} query={search} moduleId={current} moduleLabel={moduleLabel} />
          <h3 style={{ fontSize: '14px', margin: '0 0 8px' }}>Articles ({shown.length})</h3>
          {shown.length === 0 ? <Empty>{search.trim() ? 'No article matches your search.' : 'No articles here yet.'}</Empty> : (
            <div style={wrapperStyle}>
              <table style={tableStyle}>
                <thead style={theadStyle}><tr>
                  {header('title', 'Title')}{header('category', 'Kind')}{header('modules', 'Modules')}{header('updated', 'Updated')}
                </tr></thead>
                <tbody>
                  {table.rows.map(a => (
                    <tr key={a.id}>
                      <td style={tdStyle}><button type="button" style={linkButtonStyle} onClick={() => setOpenId(a.id)}>{a.title}</button></td>
                      <td style={tdStyle}>{CATEGORY_LABELS[a.category]}</td>
                      <td style={tdStyle}>{a.modules.map(moduleLabel).join(', ') || 'General'}</td>
                      <td style={tdStyle}>{dates.formatDate(a.updated_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
export default ReadTab;
