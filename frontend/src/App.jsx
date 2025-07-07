import React, { useState } from 'react'
import Header from './components/Header'
import Home from './components/Home'
import Flashcards from './components/Flashcards'
import Vocabulary from './components/Vocabulary'
import Login from './components/LogIn'
import Footer from './components/Footer'

function App() {
  const [currentView, setCurrentView] = useState('home')

  const showHome = () => setCurrentView('home')
  const showFlashcards = () => setCurrentView('flashcards')
  const showVocabulary = () => setCurrentView('vocabulary')
  const showLogin = () => setCurrentView('login')

  return (
    <div className="flex flex-col min-h-screen bg-gray-50 font-sans">
      <Header 
        showHome={showHome}
        showFlashcards={showFlashcards}
        showVocabulary={showVocabulary}
        showLogin={showLogin}
        currentView={currentView}
      />
      
      <main className="flex-grow">
        {currentView === 'home' && <Home showFlashcards={showFlashcards} showVocabulary={showVocabulary} />}
        {currentView === 'flashcards' && <Flashcards />}
        {currentView === 'vocabulary' && <Vocabulary />}
        {currentView === 'login' && <Login onLogin={() => setCurrentView('home')} />}
      </main>
      
      <Footer />
    </div>
  )
}

export default App
