import React, { useState } from 'react'
import Header from './components/Header'
import Home from './components/Home'
import Flashcards from './components/Flashcards'
import Vocabulary from './components/Vocabulary'
import Footer from './components/Footer'

function App() {
  const [currentView, setCurrentView] = useState('home')

  const showHome = () => setCurrentView('home')
  const showFlashcards = () => setCurrentView('flashcards')
  const showVocabulary = () => setCurrentView('vocabulary')

  return (
    <div className="bg-gradient-pastel min-h-screen font-sans text-slate-700">
      <Header 
        showHome={showHome}
        showFlashcards={showFlashcards}
        showVocabulary={showVocabulary}
        currentView={currentView}
      />
      
      <main>
        {currentView === 'home' && <Home showFlashcards={showFlashcards} />}
        {currentView === 'flashcards' && <Flashcards />}
        {currentView === 'vocabulary' && <Vocabulary />}
      </main>
      
      <Footer />
    </div>
  )
}

export default App
