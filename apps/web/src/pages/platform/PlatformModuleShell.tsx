import { Outlet } from 'react-router-dom';

export function PlatformModuleShell() {
  return (
    <div
      data-theme="midnight"
      className="rounded-2xl border border-slate-800/80 bg-slate-950 p-4 sm:p-6 text-slate-100 shadow-sm"
    >
      <Outlet />
    </div>
  );
}

