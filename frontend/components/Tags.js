// The tags a magnification can carry. Will give way to core's shared tags.
import React, { useEffect } from 'react';
import { useEntries } from './CryoemForm';
import {
  wrapperStyle, tableStyle, theadStyle, thStyle, tdStyle, toolbarStyle, inputStyle,
  primaryButtonStyle, buttonStyle, dangerButtonStyle, Loading, Empty, ErrorText
} from './ui';

const isDraft = value => value === null || (typeof value === 'object' && typeof value.name === 'string');
const NoTip = () => null;

// `version` changes when the other sections change; `onChanged` tells them.
function Tags({ coreApi, canWrite, version, onChanged }) {
  const { api, useSortedRows } = coreApi;
  const { SortHeader } = coreApi.ui;
  const HelpTip = coreApi.ui.HelpTip || NoTip;
  const form = useEntries(coreApi, '/help/cryoem/tags', 'help.cryoem.tagDraft', isDraft, onChanged);
  const { rows, draft, load } = form;
  const [used, setUsed] = React.useState([]);

  useEffect(() => {
    api.get('/help/cryoem/magnifications').then(res => setUsed(res.data)).catch(() => setUsed([]));
    load();
  }, [api, load, version]);

  const count = id => used.filter(m => m.tag_id === id).length;
  const table = useSortedRows(rows || [], {
    name: r => r.name,
    used: { value: r => count(r.id), type: 'number' }
  }, { rememberAs: 'help.cryoem.tags', defaultSort: { column: 'name', direction: 'asc' } });

  if (rows === null) return <Loading />;
  const header = (column, label, tipKey) => (
    <SortHeader table={table} column={column} label={label} style={thStyle}>
      <HelpTip module="help" tab="cryoem" tipKey={tipKey}>{label}</HelpTip>
    </SortHeader>
  );

  return (
    <div>
      <ErrorText>{form.error}</ErrorText>
      {canWrite && (
        <div style={toolbarStyle}>
          <button type="button" style={primaryButtonStyle} onClick={() => form.open({ id: null, name: '' })}>Add tag</button>
        </div>
      )}
      {canWrite && draft && (
        <form onSubmit={form.save} style={toolbarStyle}>
          <label>Tag name{' '}
            <input style={inputStyle} maxLength={100} required value={draft.name} onChange={e => form.set({ name: e.target.value })} />
          </label>
          <button type="submit" style={primaryButtonStyle} disabled={form.saving}>{form.saving ? 'Saving...' : 'Save tag'}</button>
          <button type="button" style={buttonStyle} disabled={form.saving} onClick={form.cancel}>Cancel</button>
        </form>
      )}
      {rows.length === 0 ? <Empty>No tags yet.</Empty> : (
        <div style={wrapperStyle}>
          <table style={tableStyle}>
            <thead style={theadStyle}><tr>
              {header('name', 'Tag', 'tag')}{header('used', 'Magnifications', 'tag_used')}
              {canWrite && <th style={thStyle}>Actions</th>}
            </tr></thead>
            <tbody>
              {table.rows.map(r => (
                <tr key={r.id}>
                  <td style={tdStyle}>{r.name}</td>
                  <td style={tdStyle}>{count(r.id)}</td>
                  {canWrite && (
                    <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                      <button type="button" style={buttonStyle} onClick={() => form.open({ ...r })}>Rename</button>{' '}
                      <button type="button" style={dangerButtonStyle}
                        onClick={() => form.remove(r.id, `Delete the tag "${r.name}"? It is taken off ${count(r.id)} magnification(s). This cannot be undone.`)}>Delete</button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
export default Tags;
