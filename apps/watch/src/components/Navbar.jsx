import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Film, Images, Search, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar({ searchQuery, onSearchChange }) {
  const { user, member, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const isVideos = location.pathname === '/' || location.pathname.startsWith('/watch');
  const isAlbums = location.pathname.startsWith('/albums');

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!isVideos) navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-800/80 bg-neutral-950/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2.5 text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-black font-bold text-sm">
              W
            </span>
            <span className="text-base font-semibold tracking-tight hidden sm:inline">
              Watch
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            <Link
              to="/"
              className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                isVideos
                  ? 'bg-neutral-800 text-white'
                  : 'text-neutral-400 hover:bg-neutral-900 hover:text-white'
              }`}
            >
              <Film className="h-4 w-4" />
              Videos
            </Link>
            <Link
              to="/albums"
              className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                isAlbums
                  ? 'bg-neutral-800 text-white'
                  : 'text-neutral-400 hover:bg-neutral-900 hover:text-white'
              }`}
            >
              <Images className="h-4 w-4" />
              Albums
            </Link>
          </nav>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex-1 max-w-md">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search videos & stories..."
              className="w-full rounded-full border border-neutral-800 bg-neutral-900 py-1.5 pl-9 pr-4 text-sm text-neutral-100 placeholder-neutral-500 outline-none focus:border-neutral-600 transition"
            />
          </div>
        </form>

        <div className="flex items-center gap-3">
          {user && (
            <div className="hidden sm:flex items-center gap-3">
              <div className="flex items-center gap-2">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={member?.displayName || 'Member'}
                    className="h-7 w-7 rounded-full object-cover border border-neutral-700"
                  />
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-800 text-xs font-medium text-neutral-200 border border-neutral-700">
                    {(member?.displayName || user.email || 'M')[0].toUpperCase()}
                  </div>
                )}
                <span className="max-w-[120px] truncate text-xs text-neutral-300 hidden lg:inline">
                  {member?.displayName || user.email}
                </span>
              </div>
              <button
                onClick={logout}
                title="Sign out"
                className="flex items-center gap-1.5 rounded-lg border border-neutral-800 px-2.5 py-1.5 text-xs text-neutral-400 hover:border-neutral-700 hover:text-white transition"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Sign out</span>
              </button>
            </div>
          )}

          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="md:hidden rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-900 hover:text-white"
            aria-label="Toggle menu"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-neutral-800 bg-neutral-950 px-4 py-3 md:hidden space-y-2">
          <Link
            to="/"
            onClick={() => setMenuOpen(false)}
            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
              isVideos ? 'bg-neutral-800 text-white' : 'text-neutral-400'
            }`}
          >
            <Film className="h-4 w-4" />
            Videos
          </Link>
          <Link
            to="/albums"
            onClick={() => setMenuOpen(false)}
            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
              isAlbums ? 'bg-neutral-800 text-white' : 'text-neutral-400'
            }`}
          >
            <Images className="h-4 w-4" />
            Albums
          </Link>
          <button
            onClick={() => {
              setMenuOpen(false);
              logout();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-400 hover:bg-neutral-900 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      )}
    </header>
  );
}
