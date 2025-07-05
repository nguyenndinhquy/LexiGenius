import React, { useState } from 'react'

const Header = ({ showHome, showFlashcards, showVocabulary, currentView }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const toggleMobileMenu = () => {
    setMobileMenuOpen(!mobileMenuOpen)
  }

  const handleNavClick = (navFunction) => {
    navFunction()
    setMobileMenuOpen(false)
  }

  return (
    <header className="glass-effect sticky top-0 z-20 border-b border-stone-200/30">
      <div className="container mx-auto">
        {/* Main Navigation */}
        <nav className="flex justify-between items-center p-4">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 bg-gradient-to-br from-teal-400 to-teal-600 rounded-full flex items-center justify-center shadow-lg">
              <svg className="h-7 w-7 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v11.494m-5.42-8.242l10.84 8.242M17.42 6.253L6.58 14.495" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gradient-teal">LexiGenius</h1>
              <p className="text-xs text-slate-500">English Learning Platform</p>
            </div>
          </div>
          
          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-1">
            <button 
              onClick={() => handleNavClick(showHome)}
              className={`nav-minimal px-4 py-2 font-medium rounded-lg ${
                currentView === 'home' ? 'text-teal-600 bg-teal-50' : 'text-slate-600'
              }`}
            >
              <svg className="w-4 h-4 inline mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"></path>
              </svg>
              Home
            </button>
            <button 
              onClick={() => handleNavClick(showFlashcards)}
              className={`nav-minimal px-4 py-2 font-medium rounded-lg ${
                currentView === 'flashcards' ? 'text-teal-600 bg-teal-50' : 'text-slate-600'
              }`}
            >
              <svg className="w-4 h-4 inline mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path>
              </svg>
              Flashcards
            </button>
            <button 
              onClick={() => handleNavClick(showVocabulary)}
              className={`nav-minimal px-4 py-2 font-medium rounded-lg ${
                currentView === 'vocabulary' ? 'text-teal-600 bg-teal-50' : 'text-slate-600'
              }`}
            >
              <svg className="w-4 h-4 inline mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v11.494m-5.42-8.242l10.84 8.242M17.42 6.253L6.58 14.495"></path>
              </svg>
              Vocabulary
            </button>
          </div>
          
          {/* Mobile Menu Button */}
          <button 
            onClick={toggleMobileMenu}
            title="Open menu" 
            className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-white/50 focus:outline-none focus:ring-2 focus:ring-teal-400"
          >
            <svg className="h-6 w-6" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16m-7 6h7" />
            </svg>
          </button>
        </nav>
        
        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden px-4 pb-4">
            <div className="space-y-2">
              <button 
                onClick={() => handleNavClick(showHome)}
                className={`block w-full text-left px-4 py-2 rounded-lg transition-colors ${
                  currentView === 'home' ? 'text-teal-600 bg-teal-50' : 'text-slate-700 hover:bg-white/50'
                }`}
              >
                <svg className="w-4 h-4 inline mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"></path>
                </svg>
                Home
              </button>
              <button 
                onClick={() => handleNavClick(showFlashcards)}
                className={`block w-full text-left px-4 py-2 rounded-lg transition-colors ${
                  currentView === 'flashcards' ? 'text-teal-600 bg-teal-50' : 'text-slate-700 hover:bg-white/50'
                }`}
              >
                <svg className="w-4 h-4 inline mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path>
                </svg>
                Flashcards
              </button>
              <button 
                onClick={() => handleNavClick(showVocabulary)}
                className={`block w-full text-left px-4 py-2 rounded-lg transition-colors ${
                  currentView === 'vocabulary' ? 'text-teal-600 bg-teal-50' : 'text-slate-700 hover:bg-white/50'
                }`}
              >
                <svg className="w-4 h-4 inline mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v11.494m-5.42-8.242l10.84 8.242M17.42 6.253L6.58 14.495"></path>
                </svg>
                Vocabulary
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  )
}

export default Header
