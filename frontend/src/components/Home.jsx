import React from 'react';

const Home = ({ showFlashcards, showVocabulary }) => {
  return (
    <div className="bg-background flex-grow">
      <div className="container mx-auto px-4 py-16 text-center">
        {/* Header */}
        <div className="mb-12">
          <h1 className="text-5xl font-bold text-primary-text mb-4">Welcome back, Alex!</h1>
          <p className="text-secondary-text text-lg">What would you like to learn today?</p>
        </div>

        {/* Tools */}
        <div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            <div 
              className="bg-white rounded-xl shadow-md p-6 transition-shadow duration-300 hover:shadow-xl cursor-pointer"
              onClick={showFlashcards}
            >
              <h3 className="text-2xl font-semibold text-primary-text mb-4">Flashcards</h3>
              <p className="text-secondary-text mb-6">Review and master words with interactive flashcards.</p>
              <span className="text-accent font-semibold hover:underline">
                Start Learning &rarr;
              </span>
            </div>
            <div 
              className="bg-white rounded-xl shadow-md p-6 transition-shadow duration-300 hover:shadow-xl cursor-pointer"
              onClick={showVocabulary}
            >
              <h3 className="text-2xl font-semibold text-primary-text mb-4">Vocabulary Lists</h3>
              <p className="text-secondary-text mb-6">Create and manage your own vocabulary lists.</p>
              <span className="text-accent font-semibold hover:underline">
                Explore Lists &rarr;
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;
