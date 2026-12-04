// CryoEM reference (the old app's Knowledge Base). Each section can be folded.
import React from 'react';
import Magnifications from './Magnifications';
import SessionOutcomes from './SessionOutcomes';
import { buttonStyle } from './ui';

const SECTIONS = [
  { key: 'magnifications', title: 'Magnification reference', component: Magnifications },
  { key: 'sessions', title: 'Session outcomes', component: SessionOutcomes }
];
const isClosed = value => Array.isArray(value);
const NoHelp = () => null;

function CryoemTab({ coreApi }) {
  const { usePageState, useModuleAccess } = coreApi;
  const HelpIcon = coreApi.ui.HelpIcon || NoHelp;
  // The server accepts changes only with the "write" page, so offer them only then.
  const { pages } = useModuleAccess('help');
  const canWrite = pages === null || pages.includes('write');
  const [closed, setClosed] = usePageState('help.cryoem.closed', [], isClosed);

  return (
    <div>
      {SECTIONS.map(({ key, title, component: Section }) => {
        const open = !closed.includes(key);
        return (
          <section key={key} style={{ marginBottom: '16px' }}>
            <h2 style={{ fontSize: '14px', margin: '0 0 8px' }}>
              <button type="button" aria-expanded={open} style={{ ...buttonStyle, border: 'none', fontSize: '14px', fontWeight: 600 }}
                onClick={() => setClosed(open ? [...closed, key] : closed.filter(k => k !== key))}>
                {open ? '▾' : '▸'} {title}
              </button>
              <HelpIcon module="help" page="cryoem" anchor={key} label={title} />
            </h2>
            {open && <Section coreApi={coreApi} canWrite={canWrite} />}
          </section>
        );
      })}
    </div>
  );
}
export default CryoemTab;
