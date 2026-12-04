// "Was this useful?" and "Report a problem" under a help page. A report being
// typed is kept until it is sent or cancelled.
import React, { useState } from 'react';
import { toolbarStyle, inputStyle, buttonStyle, primaryButtonStyle, mutedStyle, ErrorText, errorMessage } from './ui';

const isReport = value => value === null || (typeof value?.page === 'string' && typeof value.text === 'string');

function PageFeedback({ coreApi, module, page }) {
  const { api, usePageState } = coreApi;
  const [report, setReport, resetReport] = usePageState('help.read.report', null, isReport);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const id = `${module}/${page}`;
  const open = report?.page === id;

  function send(body, done) {
    setSending(true);
    setError('');
    setNote('');
    api.post('/help/feedback', { module, page, ...body })
      .then(() => { setNote(done); if (body.problem) resetReport(); })
      .catch(err => setError(errorMessage(err)))
      .finally(() => setSending(false));
  }

  return (
    <div style={{ borderTop: '1px solid var(--line)', marginTop: '16px', paddingTop: '8px' }}>
      <div style={toolbarStyle}>
        <span>Was this useful?</span>
        <button type="button" style={buttonStyle} disabled={sending} onClick={() => send({ useful: true }, 'Thank you.')}>Yes</button>
        <button type="button" style={buttonStyle} disabled={sending} onClick={() => send({ useful: false }, 'Thank you.')}>No</button>
        <button type="button" style={buttonStyle} onClick={() => { setNote(''); setReport({ page: id, text: open ? report.text : '' }); }}>Report a problem</button>
        {note && <span style={mutedStyle} role="status">{note}</span>}
      </div>
      {open && (
        <form onSubmit={e => { e.preventDefault(); send({ problem: report.text }, 'Your report was sent to staff.'); }}>
          <textarea style={{ ...inputStyle, display: 'block', width: '100%', minHeight: '80px', marginBottom: '8px', fontFamily: 'inherit' }}
            aria-label="What is wrong?" placeholder="What is wrong?" maxLength={2000} required
            value={report.text} onChange={e => setReport({ page: id, text: e.target.value })} />
          <button type="submit" style={primaryButtonStyle} disabled={sending}>{sending ? 'Sending...' : 'Send'}</button>{' '}
          <button type="button" style={buttonStyle} onClick={() => resetReport()}>Cancel</button>
        </form>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
export default PageFeedback;
