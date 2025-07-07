import React, { useState } from 'react';
import Header from './components/Header';
import Footer from './components/Footer';
import Home from './components/Home';
import Flashcards from './components/Flashcards';
import Vocabulary from './components/Vocabulary';
import LogIn from './components/LogIn';

function App({ toggleTheme, currentTheme }) {
  const [currentView, setCurrentView] = useState('home');

  const renderView = () => {
    switch (currentView) {
      case 'flashcards':
        return <Flashcards />;
      case 'vocabulary':
        return <Vocabulary />;
      case 'login':
        return <LogIn />;
      case 'home':
      default:
        return <Home showFlashcards={() => setCurrentView('flashcards')} showVocabulary={() => setCurrentView('vocabulary')} />;
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-neutral-lighter text-primary-text font-sans">
      <Header 
        showHome={() => setCurrentView('home')}
        showFlashcards={() => setCurrentView('flashcards')}
        showVocabulary={() => setCurrentView('vocabulary')}
        showLogin={() => setCurrentView('login')}
        currentView={currentView}
        toggleTheme={toggleTheme}
        currentTheme={currentTheme}
      />
      <main className="flex-grow p-4 md:p-8">
        {renderView()}
      </main>
      <Footer />
    </div>
  );
}

export default App;
