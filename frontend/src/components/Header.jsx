import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import Icon from './Icon';

// The underline grows from the left on hover and stays under the active page.
const navLink = ({ isActive }) =>
  `relative block py-1 after:absolute after:inset-x-0 after:-bottom-px after:h-px after:origin-left after:bg-fg after:transition-transform after:duration-200 ${
    isActive
      ? 'text-fg after:scale-x-100'
      : 'text-muted after:scale-x-0 hover:text-fg hover:after:scale-x-100'
  }`;

const NAV = [
  ['/flashcards', 'nav.review'],
  ['/vocabulary', 'nav.vocabulary'],
  ['/practice', 'nav.practice'],
  ['/progress', 'nav.progress'],
  ['/settings', 'nav.settings'],
];

const iconButton =
  'flex h-8 w-8 items-center justify-center rounded-md text-muted hover:bg-line/50 hover:text-fg';

const Header = ({ toggleTheme, currentTheme }) => {
  const { user, isAuthenticated, logout } = useAuth();
  const { t, lang, setLang } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  // Close the mobile menu after navigating.
  useEffect(() => setMenuOpen(false), [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const nextLang = lang === 'vi' ? 'en' : 'vi';

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4">
        <div className="flex items-center gap-8">
          <Link to="/" className="font-semibold tracking-tight">
            LexiGenius
          </Link>
          {isAuthenticated && (
            <nav aria-label={t('nav.main')} className="hidden items-center gap-5 md:flex">
              {NAV.map(([to, key]) => (
                <NavLink key={to} to={to} className={navLink}>
                  {t(key)}
                </NavLink>
              ))}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {isAuthenticated ? (
            <>
              <span
                className="hidden max-w-[160px] truncate text-muted lg:inline"
                title={user?.email}
              >
                {user?.email}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="hidden text-muted hover:text-fg md:inline"
              >
                {t('nav.logout')}
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-muted hover:text-fg">
                {t('auth.login')}
              </Link>
              <Link to="/register" className="btn-primary">
                {t('auth.signup')}
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={() => setLang(nextLang)}
            aria-label={t('nav.switchLanguage')}
            className={`${iconButton} text-xs font-medium uppercase`}
          >
            {nextLang}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t('nav.toggleTheme')}
            className={iconButton}
          >
            <Icon name={currentTheme === 'light' ? 'moon' : 'sun'} />
          </button>
          {isAuthenticated && (
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={t('nav.menu')}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              className={`${iconButton} md:hidden`}
            >
              <Icon name="menu" />
            </button>
          )}
        </div>
      </div>

      {isAuthenticated && menuOpen && (
        <nav
          id="mobile-nav"
          aria-label={t('nav.main')}
          className="animate-enter border-t border-line px-4 py-3 md:hidden"
        >
          <ul className="stagger space-y-2">
            {NAV.map(([to, key], i) => (
              <li key={to} style={{ '--i': i }}>
                <NavLink to={to} className={navLink}>
                  {t(key)}
                </NavLink>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={handleLogout}
                className="py-1 text-muted hover:text-fg"
              >
                {t('nav.logout')}
              </button>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
};

export default Header;
