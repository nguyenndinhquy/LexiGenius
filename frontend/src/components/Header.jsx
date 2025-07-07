import React from 'react';

const Header = ({ showHome, showFlashcards, showVocabulary, currentView }) => {
  return (
    <header className="bg-background/80 backdrop-blur-sm sticky top-0 z-20 border-b border-neutral/70">
      <div className="container mx-auto px-4 py-4">
        <nav className="flex justify-between items-center">
          {/* Brand */}
          <h1 
            className="text-2xl font-bold text-primary-text cursor-pointer" 
            onClick={showHome}
          >
            LexiGenius
          </h1>

          {/* Navigation */}
          <div className="flex items-center space-x-6">
            {[
              { label: 'Home', onClick: showHome, view: 'home' },
              { label: 'Flashcards', onClick: showFlashcards, view: 'flashcards' },
              { label: 'Vocabulary', onClick: showVocabulary, view: 'vocabulary' }
            ].map(({ label, onClick, view }) => (
              <button
                key={view}
                onClick={onClick}
                className={`font-medium text-secondary-text hover:text-primary-text transition-colors duration-200 ${
                  currentView === view ? 'text-primary-text border-b-2 border-accent' : ''
                }`}
              >
                {label}
              </button>
            ))}
            <button className="font-semibold py-2 px-4 rounded-lg shadow-md transition-all duration-300 ease-in-out bg-accent text-white hover:bg-opacity-90 hover:shadow-lg">
              Sign In
            </button>
          </div>
        </nav>
      </div>
    </header>
  );
};

export default Header;
