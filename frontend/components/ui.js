// Shared styles and small pieces. Colours are core's theme variables
// (docs/MFF-Core_module-ui-guide.md, "Theme and layout"), never hex.
import React from 'react';

export const CATEGORY_LABELS = { procedure: 'Procedure', policy: 'Policy', other: 'Other' };
export const AUDIENCE_LABELS = { all: 'Everyone', staff: 'Staff only' };
// Module id of the general articles in core's help.
export const GENERAL = 'core';

export const wrapperStyle = { border: '1px solid var(--line)', borderRadius: '4px', overflow: 'auto', color: 'var(--ink)' };
export const tableStyle = { width: '100%', borderCollapse: 'collapse' };
export const theadStyle = { backgroundColor: 'var(--surface-alt)' };
export const thStyle = { padding: '12px', textAlign: 'left', borderBottom: '1px solid var(--line)', fontSize: '13px' };
export const tdStyle = { padding: '12px', textAlign: 'left', borderBottom: '1px solid var(--line)', fontSize: '13px', verticalAlign: 'top' };
export const toolbarStyle = { display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginBottom: '8px', fontSize: '13px' };
export const inputStyle = { padding: '5px 8px', fontSize: '13px', border: '1px solid var(--line)', borderRadius: '4px', backgroundColor: 'var(--surface)', color: 'var(--ink)' };
export const primaryButtonStyle = { padding: '5px 10px', fontSize: '12px', border: 'none', borderRadius: '4px', cursor: 'pointer', backgroundColor: 'var(--brand)', color: 'var(--on-chrome)' };
export const buttonStyle = { padding: '4px 10px', fontSize: '12px', border: '1px solid var(--line)', borderRadius: '4px', cursor: 'pointer', backgroundColor: 'transparent', color: 'var(--ink)' };
export const dangerButtonStyle = { ...buttonStyle, border: 'none', backgroundColor: 'var(--danger)', color: 'var(--on-chrome)' };
export const linkButtonStyle = { padding: 0, border: 'none', background: 'none', cursor: 'pointer', color: 'var(--brand)', fontSize: '13px', textAlign: 'left' };
export const mutedStyle = { color: 'var(--ink-muted)', fontSize: '12px' };
const loadingStyle = { textAlign: 'center', padding: '20px' };
const emptyStyle = { padding: '20px', color: 'var(--ink-muted)', fontStyle: 'italic', border: '1px solid var(--line)', borderRadius: '4px' };

export const Loading = () => <div style={loadingStyle}>Loading...</div>;
export const Empty = ({ children }) => <div style={emptyStyle}>{children}</div>;
export const ErrorText = ({ children }) => (children ? <p style={{ color: 'var(--danger)', fontSize: '13px' }} role="alert">{children}</p> : null);

// Draws an article with core's help renderer (core v0.1.305), so it looks as in
// the help panel; an older core shows the plain text.
export function ArticleText({ coreApi, text }) {
  const HelpMarkdown = coreApi.ui.HelpMarkdown;
  // The staff markers are not text to read.
  const shown = (text || '').split('\n').filter(line => !/^<!-- \/?staff -->$/.test(line.trim())).join('\n');
  return HelpMarkdown ? <HelpMarkdown text={shown} /> : <div style={{ whiteSpace: 'pre-wrap', fontSize: '14px' }}>{shown}</div>;
}

export const errorMessage = err => err.response?.data?.error || err.message;
