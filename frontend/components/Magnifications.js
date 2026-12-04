// The magnification table: one block per magnification, one line per hole size.
import React, { useEffect, useState } from 'react';
import { useEntries } from './CryoemForm';
import {
  wrapperStyle, tableStyle, theadStyle, thStyle, tdStyle, toolbarStyle, inputStyle,
  primaryButtonStyle, buttonStyle, dangerButtonStyle, Loading, Empty, ErrorText
} from './ui';

const NUMBERS = [
  ['pixel_size', 'Pixel size (Å)', '0.001'],
  ['field_of_view', 'Field of view (nm²)', '0.01'],
  ['total_dose', 'Total dose (e/Å²)', '0.01']
];
const HOLES = [
  ['hole_size', 'Hole size (µm)', '0.01'],
  ['shots_center', 'Shots centre', '1'],
  ['movies_per_hour_center', 'Movies/hour centre', '1'],
  ['shots_sides', 'Shots sides', '1'],
  ['movies_per_hour_sides', 'Movies/hour sides', '1']
];
const emptyHole = () => Object.fromEntries(HOLES.map(([column]) => [column, '']));
const isDraft = value => value === null
  || (typeof value === 'object' && typeof value.magnification === 'string' && Array.isArray(value.holeSizes));
const NoTip = () => null;
const smallInput = { ...inputStyle, width: '9em' };

// Hole columns sort a magnification by its smallest value in that column.
const smallest = (row, column) => (row.holeSizes.length ? Math.min(...row.holeSizes.map(h => Number(h[column]))) : null);

function Magnifications({ coreApi, canWrite, version, onChanged }) {
  const { api, useSortedRows } = coreApi;
  const { SortHeader } = coreApi.ui;
  const HelpTip = coreApi.ui.HelpTip || NoTip;
  const form = useEntries(coreApi, '/help/cryoem/magnifications', 'help.cryoem.magnificationDraft', isDraft, onChanged);
  const { rows, draft, load } = form;
  const [tags, setTags] = useState([]);

  // Again when a tag is added, renamed or deleted.
  useEffect(() => {
    api.get('/help/cryoem/tags').then(res => setTags(res.data)).catch(() => setTags([]));
    load();
  }, [api, load, version]);

  const columns = {
    magnification: r => r.magnification,
    tag: r => r.tag
  };
  for (const [column] of NUMBERS) columns[column] = { value: r => r[column], type: 'number' };
  for (const [column] of HOLES) columns[column] = { value: r => smallest(r, column), type: 'number' };
  const table = useSortedRows(rows || [], columns, { rememberAs: 'help.cryoem.magnifications', defaultSort: { column: 'magnification', direction: 'asc' } });

  if (rows === null) return <Loading />;

  const setHole = (i, patch) => form.set({ holeSizes: draft.holeSizes.map((h, n) => (n === i ? { ...h, ...patch } : h)) });
  const startNew = () => form.open({ id: null, magnification: '', tag_id: null, pixel_size: '', field_of_view: '', total_dose: '', holeSizes: [emptyHole()] });
  const edit = r => form.open({ ...r, holeSizes: r.holeSizes.length ? r.holeSizes : [emptyHole()] });
  const header = (column, label) => (
    <SortHeader key={column} table={table} column={column} label={label} style={thStyle}>
      <HelpTip module="help" tab="cryoem" tipKey={column}>{label}</HelpTip>
    </SortHeader>
  );
  const number = (value, onChange, step, label, required) => (
    <input type="number" min="0" step={step} style={smallInput} required={required} aria-label={label}
      value={value} onChange={e => onChange(e.target.value)} />
  );

  return (
    <div>
      {canWrite && <div style={toolbarStyle}><button type="button" style={primaryButtonStyle} onClick={startNew}>Add magnification</button></div>}
      <ErrorText>{form.error}</ErrorText>

      {canWrite && draft && (
        <form onSubmit={form.save} style={{ marginBottom: '16px' }}>
          <div style={toolbarStyle}>
            <label>Magnification (k){' '}
              <input style={smallInput} maxLength={50} required value={draft.magnification} onChange={e => form.set({ magnification: e.target.value })} />
            </label>
            <label>Tag{' '}
              <select style={inputStyle} value={tags.some(t => t.id === draft.tag_id) ? draft.tag_id : ''}
                onChange={e => form.set({ tag_id: e.target.value ? Number(e.target.value) : null })}>
                <option value="">No tag</option>
                {tags.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            {NUMBERS.map(([column, label, step]) => (
              <label key={column}>{label}{' '}{number(draft[column], v => form.set({ [column]: v }), step, label, true)}</label>
            ))}
          </div>
          {draft.holeSizes.map((hole, i) => (
            <div key={i} style={toolbarStyle}>
              {HOLES.map(([column, label, step]) => (
                <label key={column}>{label}{' '}{number(hole[column], v => setHole(i, { [column]: v }), step, `${label}, row ${i + 1}`, false)}</label>
              ))}
              <button type="button" style={buttonStyle} onClick={() => form.set({ holeSizes: draft.holeSizes.filter((h, n) => n !== i) })}>Remove</button>
            </div>
          ))}
          <div style={toolbarStyle}>
            <button type="button" style={buttonStyle} onClick={() => form.set({ holeSizes: [...draft.holeSizes, emptyHole()] })}>Add hole size</button>
            <button type="submit" style={primaryButtonStyle} disabled={form.saving}>{form.saving ? 'Saving...' : 'Save magnification'}</button>
            <button type="button" style={buttonStyle} disabled={form.saving} onClick={form.cancel}>Cancel</button>
          </div>
        </form>
      )}

      {rows.length === 0 ? <Empty>No magnifications yet.</Empty> : (
        <div style={wrapperStyle}>
          <table style={tableStyle}>
            <thead style={theadStyle}><tr>
              {header('magnification', 'Magnification (k)')}{header('tag', 'Tag')}
              {NUMBERS.map(([column, label]) => header(column, label))}
              {HOLES.map(([column, label]) => header(column, label))}
              {canWrite && <th style={thStyle}>Actions</th>}
            </tr></thead>
            {table.rows.map(r => {
              const holes = r.holeSizes.length ? r.holeSizes : [null];
              return (
                <tbody key={r.id}>
                  {holes.map((hole, i) => (
                    <tr key={hole ? hole.id : 'none'}>
                      {i === 0 && [r.magnification, r.tag, ...NUMBERS.map(([column]) => r[column])].map((v, n) => (
                        <td key={n} rowSpan={holes.length} style={tdStyle}>{v}</td>
                      ))}
                      {hole
                        ? HOLES.map(([column]) => <td key={column} style={tdStyle}>{hole[column]}</td>)
                        : <td colSpan={HOLES.length} style={{ ...tdStyle, color: 'var(--ink-muted)' }}>No hole sizes</td>}
                      {canWrite && i === 0 && (
                        <td rowSpan={holes.length} style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                          <button type="button" style={buttonStyle} onClick={() => edit(r)}>Edit</button>{' '}
                          <button type="button" style={dangerButtonStyle}
                            onClick={() => form.remove(r.id, `Delete magnification ${r.magnification} and its hole sizes? This cannot be undone.`)}>Delete</button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              );
            })}
          </table>
        </div>
      )}
    </div>
  );
}
export default Magnifications;
