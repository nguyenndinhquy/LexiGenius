import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from './Icon';

const navLink = ({ isActive }) =>
  `py-1 border-b transition-colors ${
    isActive ? 'border-fg text-fg' : 'border-transparent text-muted hover:text-fg'
  }`;

const Header = ({ toggleTheme, currentTheme }) => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <div className="flex items-center gap-8">
          <Link to="/" className="font-semibold tracking-tight">
            LexiGenius
          </Link>
          {isAuthenticated && (
            <nav className="flex items-center gap-5">
              <NavLink to="/flashcards" className={navLink}>
                Review
              </NavLink>
              <NavLink to="/vocabulary" className={navLink}>
                Vocabulary
              </NavLink>
            </nav>
          )}
        </div>

        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <span className="hidden max-w-[180px] truncate text-muted sm:inline" title={user?.email}>
                {user?.email}
              </span>
              <button type="button" onClick={handleLogout} className="text-muted hover:text-fg">
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-muted hover:text-fg">
                Log in
              </Link>
              <Link to="/register" className="btn-primary">
                Sign up
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted hover:bg-line/50 hover:text-fg"
          >
            <Icon name={currentTheme === 'light' ? 'moon' : 'sun'} />
          </button>
        </div>
      </div>
    </header>
  );
};

export default Header;
