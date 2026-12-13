import React from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Navigate,
} from 'react-router-dom';
import {
  LayoutDashboard,
  Film,
  Images,
  Users,
  LogOut,
  ShieldAlert,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import OverviewPage from './pages/OverviewPage';
import VideosPage from './pages/VideosPage';
import AlbumsPage from './pages/AlbumsPage';
import MembersPage from './pages/MembersPage';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/videos', label: 'Videos', icon: Film },
  { to: '/albums', label: 'Albums', icon: Images },
  { to: '/members', label: 'Members', icon: Users },
];

function CrmShell() {
  const { user, member, isAdmin, loading, logout } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-950 text-sm text-neutral-400">
        Loading CRM Studio...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-neutral-950 px-4 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300 border border-amber-500/30">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-semibold text-white">Admin Access Required</h1>
        <p className="mt-2 max-w-md text-sm text-neutral-400">
          Signed in as <span className="text-neutral-200">{user.email}</span>, which
          does not have admin privileges yet.
        </p>
        <div className="mt-5 rounded-xl border border-neutral-800 bg-neutral-900 p-4 text-left text-xs text-neutral-400 max-w-md w-full">
          <p className="font-medium text-neutral-200 mb-1">
            To grant yourself admin access:
          </p>
          <p>
            Open Firebase Console → Firestore →{' '}
            <code className="text-neutral-200">channelMembers/{user.uid}</code> and
            change <code className="text-neutral-200">role</code> from{' '}
            <code className="text-neutral-200">&quot;member&quot;</code> to{' '}
            <code className="text-neutral-200">&quot;admin&quot;</code>, then refresh.
          </p>
        </div>
        <button
          onClick={logout}
          className="mt-6 rounded-lg bg-white px-4 py-2 text-sm font-medium text-black"
        >
          Sign out
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-neutral-950 text-neutral-100">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-neutral-800 bg-neutral-950 p-4 md:flex">
        <div className="mb-8 flex items-center gap-2.5 px-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-black font-bold text-sm">
            C
          </span>
          <div>
            <p className="text-sm font-semibold text-white leading-none">CRM Studio</p>
            <p className="mt-0.5 text-[11px] text-neutral-500">Watch Management</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-neutral-800 text-white'
                    : 'text-neutral-400 hover:bg-neutral-900 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-neutral-800 pt-4">
          <div className="mb-3 px-2">
            <p className="truncate text-xs font-medium text-neutral-200">
              {member?.displayName || user.email}
            </p>
            <p className="truncate text-[11px] text-neutral-500">Admin</p>
          </div>
          <button
            onClick={logout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-neutral-400 hover:bg-neutral-900 hover:text-white transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        <header className="flex items-center justify-between border-b border-neutral-800 px-4 py-3 md:hidden">
          <span className="text-sm font-semibold text-white">CRM Studio</span>
          <div className="flex items-center gap-2">
            {NAV_ITEMS.map(({ to, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `rounded-lg p-1.5 ${
                    isActive ? 'bg-neutral-800 text-white' : 'text-neutral-400'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
              </NavLink>
            ))}
          </div>
        </header>
        <main className="mx-auto max-w-6xl p-6 sm:p-8">
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/videos" element={<VideosPage />} />
            <Route path="/albums" element={<AlbumsPage />} />
            <Route path="/members" element={<MembersPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CrmShell />
      </AuthProvider>
    </BrowserRouter>
  );
}
