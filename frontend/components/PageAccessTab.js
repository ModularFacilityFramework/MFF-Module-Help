import React, { useEffect, useState } from 'react';

// Colours are core's theme variables (docs/MFF-Core_module-ui-guide.md,
// "Theme and layout"), never hex, so dark mode works.
const wrapperStyle = { border: '1px solid var(--line)', borderRadius: '4px', overflow: 'auto', color: 'var(--ink)' };
const tableStyle = { width: '100%', borderCollapse: 'collapse' };
const theadStyle = { backgroundColor: 'var(--surface-alt)' };
const thStyle = { padding: '12px', textAlign: 'left', borderBottom: '1px solid var(--line)', fontSize: '13px' };
const tdStyle = { padding: '12px', textAlign: 'left', borderBottom: '1px solid var(--line)', fontSize: '13px' };
const loadingStyle = { textAlign: 'center', padding: '20px' };
const errorStyle = { textAlign: 'center', padding: '20px', color: 'var(--danger)', border: '1px solid var(--danger)', borderRadius: '4px', margin: '10px 0' };
const hintStyle = { fontSize: '12px', color: 'var(--ink)', backgroundColor: 'var(--surface-alt)', border: '1px solid var(--status-warn)', borderRadius: '4px', padding: '8px 12px', display: 'inline-block', marginBottom: '12px' };
const saveButtonStyle = { padding: '5px 10px', color: 'var(--on-chrome)', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', backgroundColor: 'var(--brand)', marginTop: '12px' };
const savedChipStyle = { display: 'inline-block', padding: '2px 6px', margin: '0 0 0 10px', borderRadius: '3px', fontSize: '11px', color: 'var(--on-chrome)', backgroundColor: 'var(--status-ok)' };

const unsavedChipStyle = { marginLeft: '10px', fontSize: '12px', color: 'var(--ink-muted)' };
const discardButtonStyle = { padding: '5px 10px', marginLeft: '10px', marginTop: '12px', border: '1px solid var(--line)', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', backgroundColor: 'var(--surface)', color: 'var(--ink)' };

// A saved draft is { pageKey: [role, ...] }, or null when there is none.
function isDraft(value) {
  return value === null || (typeof value === 'object' && !Array.isArray(value) && Object.values(value).every(Array.isArray));
}

// Older cores have no help components.
const NoHelpTip = ({ children }) => children || null;

function PageAccessTab({ coreApi }) {
  const HelpTip = coreApi.ui.HelpTip || NoHelpTip;
  const { api, usePageState, useSortedRows } = coreApi;
  const { SortHeader } = coreApi.ui;
  const [pages, setPages] = useState([]);
  const [roles, setRoles] = useState([]);
  const [savedAccess, setSavedAccess] = useState({});
  const [canSave, setCanSave] = useState(false);
  const [draft, setDraft, resetDraft] = usePageState('help.pageAccess.draft', null, isDraft);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    // 403 means "may look, may not change"; any other failure is a real error.
    const askCanSave = api.get('/help/page-access/can-save')
      .then(() => true)
      .catch(err => { if (err.response?.status === 403) return false; throw err; });
    Promise.all([api.get('/help/page-access'), askCanSave])
      .then(([res, allowed]) => {
        setPages(res.data.pages);
        setRoles(res.data.roles);
        setSavedAccess(res.data.access);
        setCanSave(allowed);
      })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, [api]);

  // Unsaved ticks are kept per user until saved or discarded.
  const unsaved = canSave && draft !== null;
  const access = unsaved ? { ...savedAccess, ...draft } : savedAccess;

  const columns = { page: page => page.label };
  for (const role of roles) columns[`role:${role}`] = page => (access[page.key] || []).includes(role);
  const table = useSortedRows(pages, columns, { rememberAs: 'help.pageAccess.table' });

  function toggleRole(pageKey, role) {
    if (!canSave) return;
    setSaved(false);
    setDraft(prev => {
      const base = prev || savedAccess;
      const current = base[pageKey] || [];
      const next = current.includes(role) ? current.filter(r => r !== role) : [...current, role];
      return { ...base, [pageKey]: next };
    });
  }

  function handleSave() {
    setSaving(true);
    setError('');
    api.put('/help/page-access', { access })
      .then(() => { setSavedAccess(access); resetDraft(); setSaved(true); })
      .catch(err => setError(err.message))
      .finally(() => setSaving(false));
  }

  if (loading) return <div style={loadingStyle}>Loading...</div>;
  if (error) return <div style={errorStyle}>{error}</div>;

  return (
    <div>
      {!canSave && <p style={hintStyle}>Read-only - only developers and administrators can change page access.</p>}
      <div style={wrapperStyle}>
        <table style={tableStyle}>
          <thead style={theadStyle}><tr>
            <SortHeader table={table} column="page" label="Page" style={thStyle}><HelpTip module="help" tab="page-access" tipKey="page">Page</HelpTip></SortHeader>
            {roles.map(role => <SortHeader key={role} table={table} column={`role:${role}`} label={role} style={thStyle}><HelpTip module="help" tab="page-access" tipKey="role">{role}</HelpTip></SortHeader>)}
          </tr></thead>
          <tbody>
            {table.rows.map(page => (
              <tr key={page.key}>
                <td style={tdStyle}>{page.label}</td>
                {roles.map(role => (
                  <td key={role} style={tdStyle}>
                    <input type="checkbox" checked={(access[page.key] || []).includes(role)} disabled={!canSave} onChange={() => toggleRole(page.key, role)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {canSave && (
        <div>
          <button style={saveButtonStyle} onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
          <HelpTip module="help" tab="page-access" tipKey="save" />
          {unsaved && <button style={discardButtonStyle} onClick={() => resetDraft()} disabled={saving}>Discard changes</button>}
          {unsaved && <span style={unsavedChipStyle}>Unsaved changes</span>}
          {saved && <span style={savedChipStyle}>Saved</span>}
        </div>
      )}
    </div>
  );
}
export default PageAccessTab;
