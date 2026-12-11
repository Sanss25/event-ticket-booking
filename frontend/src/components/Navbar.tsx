import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  return (
    <header className="border-b border-slate-800 px-4 py-4 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
        <Link to="/" className="text-2xl font-bold">StagePass</Link>
        <nav className="flex w-full flex-wrap items-center justify-between gap-3 sm:w-auto sm:justify-end sm:gap-4">
          <Link to="/bookings" className="text-indigo-200">My Bookings</Link>
          <span className="max-w-full break-words">{user?.name}</span>
          <button onClick={logout} className="min-h-11 rounded-lg border border-slate-700 px-3 py-2">Log Out</button>
        </nav>
      </div>
    </header>
  );
}
