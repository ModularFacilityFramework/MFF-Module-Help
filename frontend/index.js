// Module entry point. mff-core's auto-loader (App_frontend/src/core/moduleLoader.js)
// finds this file and calls register(coreApi) once at app startup - see
// docs/MFF-Core_module-core-api.md for the full coreApi contract. This file is the ONLY place
// this module's frontend talks to core.
//
// The Dashboard tab and the left-menu entry are one page: both calls below take
// the same label and the same component, and core shows them as one. The menu
// page is kept for its path, which this module's notifications link to.
//
// `position` below is NOT part of coreApi today - registerDashboardTab only
// reads {key, label, component}, so this field is currently a no-op. It's
// left in as the shape of a pending core feature request (numeric ordering
// for the Dashboard tab bar, WordPress-style magic numbers, so a module can
// land e.g. right after the File Upload tab). Remove it if that request
// gets dropped; update the value once core actually implements and
// publishes real position numbers.
import Dashboard from './components/Dashboard';
import manifest from '../module.manifest.json';

export function register(coreApi) {
  const Page = () => <Dashboard coreApi={coreApi} />;

  coreApi.registerDashboardTab(manifest.id, {
    key: manifest.id,
    label: manifest.label,
    icon: '?', // older cores ignore it
    component: Page,
    position: 11 // placeholder - see comment above; real value depends on core's published numbers
  });

  coreApi.registerMenuPage(manifest.id, {
    key: manifest.id,
    label: manifest.label,
    icon: '?', // older cores ignore it
    path: `/${manifest.id}`,
    component: Page
  });
}
