import React from 'react'

const Home = ({ showFlashcards }) => {
  return (
    <section className="container mx-auto px-4 py-20 fade-in-down">
      <div className="text-center">
        <h2 className="text-5xl md:text-7xl font-extrabold text-gradient-pastel mb-6 pulse-subtle">
          Welcome to LexiGenius
        </h2>
        <p className="text-xl md:text-2xl text-slate-600 mb-16 max-w-2xl mx-auto">
          Your AI-powered English learning companion designed to make vocabulary mastery effortless and enjoyable
        </p>
        
        <div className="grid md:grid-cols-3 gap-8 mt-16 max-w-5xl mx-auto">
          <div className="feature-card glass-effect p-8 rounded-2xl text-center">
            <div className="float w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-teal-400 to-teal-600 rounded-full flex items-center justify-center">
              <span className="text-3xl">📚</span>
            </div>
            <h3 className="text-2xl font-bold mb-4 text-slate-800">Interactive Flashcards</h3>
            <p className="text-slate-600 leading-relaxed">
              Master vocabulary with our intelligent, spaced-repetition flashcard system designed for optimal retention.
            </p>
          </div>
          
          <div className="feature-card glass-effect p-8 rounded-2xl text-center">
            <div className="float-delayed w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-lime-400 to-lime-600 rounded-full flex items-center justify-center">
              <span className="text-3xl">🤖</span>
            </div>
            <h3 className="text-2xl font-bold mb-4 text-slate-800">AI Text Corrector</h3>
            <p className="text-slate-600 leading-relaxed">
              Get instant, insightful feedback on your writing to improve grammar, style, and vocabulary usage.
            </p>
          </div>
          
          <div className="feature-card glass-effect p-8 rounded-2xl text-center">
            <div className="float-delayed-2 w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-sky-400 to-sky-600 rounded-full flex items-center justify-center">
              <span className="text-3xl">📈</span>
            </div>
            <h3 className="text-2xl font-bold mb-4 text-slate-800">Progress Tracking</h3>
            <p className="text-slate-600 leading-relaxed">
              Visualize your learning journey and stay motivated with detailed progress reports and achievements.
            </p>
          </div>
        </div>
        
        <div className="mt-20">
          <button 
            onClick={showFlashcards}
            className="btn-minimal bg-gradient-to-r from-teal-500 to-teal-600 hover:from-teal-600 hover:to-teal-700 text-white font-bold rounded-full px-12 py-4 shadow-2xl text-lg"
          >
            Start Learning Now
          </button>
        </div>
      </div>
    </section>
  )
}

export default Home
