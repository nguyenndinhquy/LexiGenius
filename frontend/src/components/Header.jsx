import React from 'react';

const Header = ({ showHome, showFlashcards, showVocabulary, showLogin, currentView, toggleTheme, currentTheme }) => {
  return (
    <header className="bg-surface/95 backdrop-blur-lg sticky top-0 z-50 border-b border-border shadow-md">
      <div className="container mx-auto px-4 py-4">
        <nav className="flex justify-between items-center">
          {/* Brand */}
          <h1 
            className="text-3xl font-mono text-primary-text font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent cursor-pointer transition-transform duration-200 warps-text hover:scale-105"            style={{ '--warp-degree': Math.random() * 20 - 10 + 'deg' }}

            onClick={showHome}
          >
            LexiGenius
          </h1>

          {/* Navigation */}
          <div className="flex items-center space-x-8">
            {[
              { label: 'Home', onClick: showHome, view: 'home', icon: '🏠' },
              { label: 'Flashcards', onClick: showFlashcards, view: 'flashcards', icon: '📚' },
              { label: 'Vocabulary', onClick: showVocabulary, view: 'vocabulary', icon: '📝' },
              { label: 'Login', onClick: showLogin, view: 'login', icon: '👤' } 
            ].map(({ label, onClick, view, icon }) => (
              <button
                key={view}
                onClick={onClick}
                className={`group flex items-center space-x-2 px-4 py-2 rounded-lg font-medium transition-all duration-200 ${
                  currentView === view 
                    ? 'bg-primary/10 text-primary shadow-sm' 
                    : 'text-secondary-text hover:text-primary hover:bg-primary/5'
                }`}
              >
                <span className="text-lg transition-transform duration-200 group-hover:scale-110">{icon}</span>
                <span>{label}</span>
              </button>
            ))}
            
            {/* Theme Toggler */}
            <button
              onClick={toggleTheme}
              className="flex items-center justify-center w-10 h-10 rounded-full bg-surface hover:bg-neutral-light transition-all duration-200 text-2xl"
            >
              {currentTheme === 'light' ? '🌕' : '☀️'}
            </button>
          </div>
        </nav>
      </div>
    </header>
  );
};

export default Header;
