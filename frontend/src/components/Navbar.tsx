import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navClass = ({ isActive }: { isActive: boolean }) => `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-indigo-500/15 text-indigo-200' : 'text-slate-300 hover:bg-slate-800 hover:text-white'}`;
  return (
    <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/90 px-4 py-3 backdrop-blur-xl sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
        <Link to="/" className="bg-gradient-to-r from-fuchsia-300 to-indigo-300 bg-clip-text text-2xl font-black tracking-tight text-transparent">StagePass</Link>
        <button type="button" aria-label="Toggle navigation" aria-expanded={mobileOpen} onClick={() => setMobileOpen((open) => !open)} className="min-h-11 min-w-11 rounded-lg border border-slate-700 text-lg sm:hidden">{mobileOpen ? '×' : '☰'}</button>
        <nav className={`${mobileOpen ? 'flex' : 'hidden'} w-full flex-col gap-2 border-t border-slate-800 pt-3 sm:flex sm:w-auto sm:flex-row sm:items-center sm:gap-2 sm:border-0 sm:pt-0`}>
          <NavLink to="/" end className={navClass} onClick={() => setMobileOpen(false)}>Discover</NavLink>
          <NavLink to="/bookings" className={navClass} onClick={() => setMobileOpen(false)}>My Bookings</NavLink>
          {user?.role === 'ADMIN' && <NavLink to="/admin" className={navClass} onClick={() => setMobileOpen(false)}>Admin</NavLink>}
          <span className="px-3 text-sm text-slate-400">{user?.name}</span>
          <button onClick={logout} className="min-h-11 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 transition hover:border-slate-500">Log Out</button>
        </nav>
      </div>
    </header>
  );
}
