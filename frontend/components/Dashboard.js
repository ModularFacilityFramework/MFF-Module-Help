// This module's top-level content - the component actually passed to
// registerDashboardTab/registerMenuPage in frontend/index.js. Renders inside
// core's own Dashboard content wrapper (registerDashboardTab case) or inside
// the persistent shell (registerMenuPage case) - either way core already
// applies the outer page padding/background, so this component starts
// directly with its own sub-tab bar, no full-page wrapper of its own. See
// docs/MFF-Core_module-ui-guide.md (sub-tab bar pattern) for where these style values
// come from - they're not invented, they match core's own Setup tab
// (Preferences/File Upload) exactly, so this stays visually native.
//
// Who sees what is set on core's Access page: the module itself, then the
// "cryoem", "write" and "feedback" pages declared in module.manifest.json.
import React from 'react';
import ReadTab from './ReadTab';
import CryoemTab from './CryoemTab';
import WriteTab from './WriteTab';
import FeedbackTab from './FeedbackTab';

const TABS = [
  { key: 'read', label: 'Read', component: ReadTab },
  { key: 'cryoem', label: 'CryoEM reference', page: 'cryoem', component: CryoemTab },
  { key: 'write', label: 'Write articles', page: 'write', component: WriteTab },
  { key: 'feedback', label: 'Feedback', page: 'feedback', component: FeedbackTab }
];

// Colours are core's theme variables (docs/MFF-Core_module-ui-guide.md,
// "Theme and layout"), never hex, so dark mode works.
const tabBarStyle = {
  display: 'flex',
  borderBottom: '1px solid var(--line)',
  marginBottom: '8px',
  backgroundColor: 'var(--surface-alt)'
};

function tabStyle(isActive) {
  return {
    padding: '6px 14px',
    cursor: 'pointer',
    color: isActive ? 'var(--brand)' : 'var(--ink)',
    backgroundColor: isActive ? 'var(--surface)' : 'transparent',
    borderBottom: isActive ? '2px solid var(--brand)' : 'none',
    fontWeight: isActive ? 600 : 'normal',
    fontSize: '13px'
  };
}

const helpIconStyle = { alignSelf: 'center', marginLeft: '8px' };

const contentPanelStyle = {
  backgroundColor: 'var(--surface)',
  color: 'var(--ink)'
};

const loadingStyle = { textAlign: 'center', padding: '20px' };

// Older cores have no help components.
const NoHelpIcon = () => null;

function Dashboard({ coreApi }) {
  const HelpIcon = coreApi.ui?.HelpIcon || NoHelpIcon;
  const { usePageState, useModuleAccess } = coreApi;
  const { loading, pages } = useModuleAccess('help');
  const [activeTab, setActiveTab] = usePageState('help.dashboard.tab', 'read', TABS.map(t => t.key));

  if (loading) return <div style={loadingStyle}>Loading...</div>;

  const visibleTabs = TABS.filter(tab => !tab.page || pages === null || pages.includes(tab.page));
  const currentTab = visibleTabs.find(t => t.key === activeTab) || visibleTabs[0];
  const ActiveComponent = currentTab.component;

  return (
    <div>
      <div style={tabBarStyle}>
        {visibleTabs.map(tab => (
          <div
            key={tab.key}
            style={tabStyle(tab.key === currentTab.key)}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </div>
        ))}
        {/* "?" for the inner tab shown; core draws nothing while it has no page. */}
        <span style={helpIconStyle}>
          <HelpIcon module="help" page={currentTab.key} label={currentTab.label} />
        </span>
      </div>
      <div style={contentPanelStyle}>
        <ActiveComponent coreApi={coreApi} />
      </div>
    </div>
  );
}

export default Dashboard;
