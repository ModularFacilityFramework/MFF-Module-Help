// Session outcomes: what a data collection session gave. All typed in.
import React from 'react';
import { useEntries } from './CryoemForm';
import {
  wrapperStyle, tableStyle, theadStyle, thStyle, tdStyle, toolbarStyle, inputStyle,
  primaryButtonStyle, buttonStyle, dangerButtonStyle, Loading, Empty, ErrorText
} from './ui';

// [column, form label, table heading, step]
const NUMBERS = [
  ['eer1_pixel_size', 'EER 1 (Å/px)', 'EER 1 (Å/px)', '0.001'],
  ['eer2_pixel_size', 'EER 2 (Å/px)', 'EER 2 (Å/px)', '0.001'],
  ['total_dose', 'Total dose (e/Å²)', 'Dose (e/Å²)', '0.01'],
  ['movies_kept', 'Movies kept', 'Kept', '1'],
  ['reject_percent', 'Reject (%)', 'Reject (%)', '0.01'],
  ['movies_with_particles', 'Movies with particles', 'With particles', '1'],
  ['particles_total', 'Particles total', 'Total', '1'],
  ['particles_range_min', 'Particles range min', null, '1'],
  ['particles_range_max', 'Particles range max', null, '1'],
  ['particles_average', 'Particles average', 'Average', '0.01'],
  ['resolution', 'Resolution (Å)', 'Resolution (Å)', '0.001']
];
// The table shows the range as one column, after the total.
const SHOWN = NUMBERS.filter(n => n[2]).flatMap(n => (n[0] === 'particles_total' ? [n, ['range', '', 'Range']] : [n]));
const isDraft = value => value === null || (typeof value === 'object' && typeof value.microscope === 'string');
const NoTip = () => null;

function SessionOutcomes({ coreApi, canWrite }) {
  const { useSortedRows, dates } = coreApi;
  const { SortHeader, DateInput } = coreApi.ui;
  const HelpTip = coreApi.ui.HelpTip || NoTip;
  const form = useEntries(coreApi, '/help/cryoem/sessions', 'help.cryoem.sessionDraft', isDraft);
  const { rows, draft } = form;

  const columns = {
    session_date: { value: r => r.session_date, type: 'date' },
    microscope: r => r.microscope,
    range: { value: r => r.particles_range_min, type: 'number' }
  };
  for (const [column] of NUMBERS) columns[column] = { value: r => r[column], type: 'number' };
  const table = useSortedRows(rows || [], columns, { rememberAs: 'help.cryoem.sessions', defaultSort: { column: 'session_date', direction: 'desc' } });

  if (rows === null) return <Loading />;

  const startNew = () => form.open({ id: null, session_date: '', microscope: '', ...Object.fromEntries(NUMBERS.map(n => [n[0], ''])) });
  const header = (column, label) => (
    <SortHeader key={column} table={table} column={column} label={label} style={thStyle}>
      <HelpTip module="help" tab="cryoem" tipKey={column}>{label}</HelpTip>
    </SortHeader>
  );

  return (
    <div>
      {canWrite && <div style={toolbarStyle}><button type="button" style={primaryButtonStyle} onClick={startNew}>Add session</button></div>}
      <ErrorText>{form.error}</ErrorText>

      {canWrite && draft && (
        <form onSubmit={form.save} style={{ marginBottom: '16px' }}>
          <div style={toolbarStyle}>
            <label>Date{' '}
              <DateInput value={draft.session_date} required style={inputStyle} aria-label="Date" onChange={v => form.set({ session_date: v })} />
            </label>
            <label>Microscope{' '}
              <input style={inputStyle} maxLength={100} required value={draft.microscope} onChange={e => form.set({ microscope: e.target.value })} />
            </label>
            {NUMBERS.map(([column, label, , step]) => (
              <label key={column}>{label}{' '}
                <input type="number" min="0" step={step} required style={{ ...inputStyle, width: '9em' }} aria-label={label}
                  value={draft[column]} onChange={e => form.set({ [column]: e.target.value })} />
              </label>
            ))}
          </div>
          <div style={toolbarStyle}>
            <button type="submit" style={primaryButtonStyle} disabled={form.saving}>{form.saving ? 'Saving...' : 'Save session'}</button>
            <button type="button" style={buttonStyle} disabled={form.saving} onClick={form.cancel}>Cancel</button>
          </div>
        </form>
      )}

      {rows.length === 0 ? <Empty>No session outcomes yet.</Empty> : (
        <div style={wrapperStyle}>
          <table style={tableStyle}>
            <thead style={theadStyle}><tr>
              {header('session_date', 'Date')}{header('microscope', 'Microscope')}
              {SHOWN.map(([column, , label]) => header(column, label))}
              {canWrite && <th style={thStyle}>Actions</th>}
            </tr></thead>
            <tbody>
              {table.rows.map(r => (
                <tr key={r.id}>
                  <td style={tdStyle}>{dates.formatDate(r.session_date)}</td>
                  <td style={tdStyle}>{r.microscope}</td>
                  {SHOWN.map(([column]) => (
                    <td key={column} style={tdStyle}>{column === 'range' ? `${r.particles_range_min}-${r.particles_range_max}` : r[column]}</td>
                  ))}
                  {canWrite && (
                    <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                      <button type="button" style={buttonStyle} onClick={() => form.open({ ...r })}>Edit</button>{' '}
                      <button type="button" style={dangerButtonStyle}
                        onClick={() => form.remove(r.id, `Delete the session of ${dates.formatDate(r.session_date)} on ${r.microscope}? This cannot be undone.`)}>Delete</button>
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
export default SessionOutcomes;
