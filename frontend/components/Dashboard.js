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
// Add a new tab here for every real page/section this module grows -
// OverviewTab is this template's one example tab, PageAccessTab is a
// genuinely reusable pattern (gate this module's own tabs by role), not
// template filler - keep it as new tabs get added.
import React, { useEffect, useState } from 'react';
import OverviewTab from './OverviewTab';
import PageAccessTab from './PageAccessTab';

// 'page-access' is deliberately not in here - it's staff-only by the same
// canManageUsers check that gates editing it in PageAccessTab.js, not
// something the access list itself can grant/revoke.
const TABS = [
  { key: 'overview', label: 'Overview', component: OverviewTab }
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
  const { api, useAuth, useRoles, usePageState } = coreApi;
  const { userData } = useAuth();
  const { canManageUsers, roles: userRoles } = useRoles(userData);

  // PageAccessTab.js writes this same config - staff always see every tab
  // (same as elsewhere in this module), everyone else only sees a tab once
  // one of their roles has been explicitly granted it there.
  const [access, setAccess] = useState(null);
  const [activeTab, setActiveTab] = usePageState('help.dashboard.tab', 'overview', ['overview', 'page-access']);

  useEffect(() => {
    api.get('/help/page-access')
      .then(res => setAccess(res.data.access))
      .catch(() => setAccess({}));
  }, [api]);

  if (access === null) return <div style={loadingStyle}>Loading...</div>;

  const visibleTabs = TABS.filter(
    tab => canManageUsers || (access[tab.key] || []).some(role => userRoles.includes(role))
  );
  if (canManageUsers) visibleTabs.push({ key: 'page-access', label: 'Page Access', component: PageAccessTab });

  const currentTab = visibleTabs.find(t => t.key === activeTab) || visibleTabs[0];
  if (!currentTab) return <div style={loadingStyle}>You don't have access to any tab in this module.</div>;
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
