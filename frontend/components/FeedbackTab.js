// Answers to "Was this useful?" and problem reports. Shown, and served, only
// for people with the "feedback" page.
import React, { useCallback, useEffect, useState } from 'react';
import {
  wrapperStyle, tableStyle, theadStyle, thStyle, tdStyle, toolbarStyle, inputStyle, buttonStyle, Loading, Empty, ErrorText, errorMessage
} from './ui';

const KIND_LABELS = { problem: 'Problem', useful: 'Useful', not_useful: 'Not useful' };
const FILTERS = { open: 'Problems to deal with', problems: 'All problems', all: 'Everything' };
const NoHelp = () => null;

function FeedbackTab({ coreApi }) {
  const { api, usePageState, useSortedRows, dates } = coreApi;
  const { SortHeader } = coreApi.ui;
  const HelpIcon = coreApi.ui.HelpIcon || NoHelp;
  const HelpTip = coreApi.ui.HelpTip || NoHelp;
  const [rows, setRows] = useState(null);
  const [filter, setFilter] = usePageState('help.feedback.filter', 'open', Object.keys(FILTERS));
  const [error, setError] = useState('');

  const load = useCallback(() => api.get('/help/feedback')
    .then(res => setRows(res.data))
    .catch(err => { setRows([]); setError(errorMessage(err)); }), [api]);
  useEffect(() => { load(); }, [load]);

  const shown = (rows || []).filter(r => filter === 'all'
    || (r.kind === 'problem' && (filter === 'problems' || !r.handled_at)));
  const table = useSortedRows(shown, {
    date: { value: r => r.created_at, type: 'date' },
    where: r => `${r.module_id}/${r.page}`,
    kind: r => KIND_LABELS[r.kind],
    message: r => r.message,
    from: r => r.from,
    done: { value: r => r.handled_at, type: 'date' }
  }, { rememberAs: 'help.feedback.table' });

  function mark(row, handled) {
    setError('');
    api.put(`/help/feedback/${row.id}`, { handled }).then(load).catch(err => setError(errorMessage(err)));
  }

  if (rows === null) return <Loading />;

  const header = (column, label) => <SortHeader table={table} column={column} label={label} style={thStyle}>{label}</SortHeader>;
  return (
    <div>
      <div style={toolbarStyle}>
        <label>Show{' '}
          <select style={inputStyle} value={filter} onChange={e => setFilter(e.target.value)}>
            {Object.entries(FILTERS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <HelpTip module="help" tab="feedback" tipKey="show" />
        <HelpIcon module="help" page="feedback" label="Feedback" />
      </div>
      <ErrorText>{error}</ErrorText>
      {shown.length === 0 ? <Empty>Nothing to show.</Empty> : (
        <div style={wrapperStyle}>
          <table style={tableStyle}>
            <thead style={theadStyle}><tr>
              {header('date', 'Date')}{header('where', 'Help page')}{header('kind', 'Answer')}
              {header('message', 'Message')}{header('from', 'From')}{header('done', 'Done')}
            </tr></thead>
            <tbody>
              {table.rows.map(r => (
                <tr key={r.id}>
                  <td style={tdStyle}>{dates.formatDateTime(r.created_at)}</td>
                  <td style={tdStyle}>{r.module_id} / {r.page}</td>
                  <td style={tdStyle}>{KIND_LABELS[r.kind]}</td>
                  <td style={{ ...tdStyle, whiteSpace: 'pre-wrap' }}>{r.message}</td>
                  <td style={tdStyle}>{r.from}</td>
                  <td style={tdStyle}>
                    {r.kind === 'problem' && (r.handled_at
                      ? <>{dates.formatDate(r.handled_at)}{' '}<button type="button" style={buttonStyle} onClick={() => mark(r, false)}>Reopen</button></>
                      : <button type="button" style={buttonStyle} onClick={() => mark(r, true)}>Mark done</button>)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
export default FeedbackTab;
