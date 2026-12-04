// Core's help pages: the pages of the module picked in the index, or the search
// results from every module the user may use. Articles are left out here, since
// the page lists them itself.
import React, { useEffect, useState } from 'react';
import { wrapperStyle, tableStyle, theadStyle, thStyle, tdStyle, linkButtonStyle, mutedStyle, GENERAL } from './ui';

const isArticle = page => /^article-\d+$/.test(page);
const headingStyle = { fontSize: '14px', margin: '0 0 8px' };

function Results({ coreApi, rows, moduleLabel, open }) {
  const { useSortedRows } = coreApi;
  const { SortHeader } = coreApi.ui;
  const table = useSortedRows(rows, {
    module: r => moduleLabel(r.module),
    title: r => r.title,
    heading: r => r.heading,
    snippet: r => r.snippet
  }, { rememberAs: 'help.read.results' });
  const header = (column, label) => <SortHeader table={table} column={column} label={label} style={thStyle}>{label}</SortHeader>;
  return (
    <div style={{ ...wrapperStyle, marginBottom: '16px' }}>
      <table style={tableStyle}>
        <thead style={theadStyle}><tr>
          {header('module', 'Module')}{header('title', 'Page')}{header('heading', 'Section')}{header('snippet', 'Text found')}
        </tr></thead>
        <tbody>
          {table.rows.map(r => (
            <tr key={`${r.module}/${r.page}/${r.anchor || ''}/${r.heading || ''}/${r.snippet || ''}`}>
              <td style={tdStyle}>{moduleLabel(r.module)}</td>
              <td style={tdStyle}><button type="button" style={linkButtonStyle} onClick={() => open(r.module, r.page, r.anchor)}>{r.title}</button></td>
              <td style={tdStyle}>{r.heading}</td>
              <td style={tdStyle}>{r.snippet}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function HelpPages({ coreApi, query, moduleId, moduleLabel }) {
  const { api } = coreApi;
  const [results, setResults] = useState(null);
  const [pages, setPages] = useState([]);
  const q = query.trim();

  useEffect(() => {
    if (!q) { setResults(null); return undefined; }
    let live = true;
    const wait = setTimeout(() => {
      api.get('/user-help/_search', { params: { q } })
        .then(res => live && setResults(res.data.results.filter(r => !isArticle(r.page))))
        .catch(() => live && setResults([]));
    }, 300);
    return () => { live = false; clearTimeout(wait); };
  }, [api, q]);

  useEffect(() => {
    setPages([]);
    if (q || !moduleId) return undefined;
    let live = true;
    api.get(`/user-help/${moduleId}`)
      .then(res => live && setPages(res.data.pages.filter(p => !isArticle(p.page))))
      .catch(() => {}); // no help pages for this module
    return () => { live = false; };
  }, [api, q, moduleId]);

  // Without core's help panel there is nothing to open these pages in.
  if (!coreApi.openHelp) return null;
  const open = (module, page, anchor) => coreApi.openHelp(module, page, anchor);

  if (q) {
    const rows = (results || []).filter(r => !moduleId || r.module === moduleId);
    return (
      <>
        <h3 style={headingStyle}>Help pages ({results === null ? '...' : rows.length})</h3>
        {rows.length > 0
          ? <Results coreApi={coreApi} rows={rows} moduleLabel={moduleLabel} open={open} />
          : <p style={mutedStyle}>{results === null ? 'Searching...' : 'No help page matches your search.'}</p>}
      </>
    );
  }
  if (!moduleId) return <p style={mutedStyle}>Pick a module on the left to see its help pages, or search all help.</p>;
  if (pages.length === 0) return null;
  return (
    <>
      <h3 style={headingStyle}>Help pages{moduleId === GENERAL ? ' about MFF' : ''}</h3>
      <ul style={{ marginTop: 0 }}>
        {pages.map(p => (
          <li key={p.page}><button type="button" style={linkButtonStyle} onClick={() => open(moduleId, p.page)}>{p.title}</button></li>
        ))}
      </ul>
    </>
  );
}
export default HelpPages;
