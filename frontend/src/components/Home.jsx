import React from 'react';

const Home = ({ showFlashcards, showVocabulary }) => {
  return (
    <div className="flex-grow">
      <div className="container mx-auto px-4 py-16">
        {/* Hero Section */}
        <div className="text-center mb-16 animate-slide-up">
          <h1 className="text-6xl font-bold mb-6">
            <span className="bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">
              Welcome back, Alex!
            </span>
          </h1>
          <p className="text-secondary-text text-xl mb-8 max-w-2xl mx-auto">
            Master English vocabulary with our interactive learning tools. 
            Track your progress and build confidence with every word.
          </p>
          <div className="flex justify-center items-center space-x-6 text-secondary-text">
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 bg-success rounded-full"></div>
              <span>23 words learned today</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 bg-primary rounded-full"></div>
              <span>5 day streak</span>
            </div>
          </div>
        </div>

        {/* Learning Tools */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto mb-16 animate-fade-in">
          <div 
            className="group bg-gradient-to-br from-primary/5 to-primary/10 rounded-2xl p-8 shadow-lg hover:shadow-xl transition-all duration-300 cursor-pointer hover:-translate-y-1 border border-primary/20"
            onClick={showFlashcards}
          >
            <div className="flex items-center mb-6">
              <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center text-white text-2xl mr-4 group-hover:scale-110 transition-transform duration-300">
                📚
              </div>
              <h3 className="text-2xl font-bold text-primary-text">Flashcards</h3>
            </div>
            <p className="text-secondary-text mb-6 text-lg">
              Review and master words with interactive flashcards. Perfect for quick learning sessions.
            </p>
            <div className="flex items-center justify-between">
              <span className="text-primary font-semibold group-hover:text-primary-dark transition-colors duration-200">
                Start Learning →
              </span>
              <div className="text-sm text-primary/70">
                156 cards ready
              </div>
            </div>
          </div>

          <div 
            className="group bg-gradient-to-br from-secondary/5 to-secondary/10 rounded-2xl p-8 shadow-lg hover:shadow-xl transition-all duration-300 cursor-pointer hover:-translate-y-1 border border-secondary/20"
            onClick={showVocabulary}
          >
            <div className="flex items-center mb-6">
              <div className="w-12 h-12 bg-secondary rounded-xl flex items-center justify-center text-white text-2xl mr-4 group-hover:scale-110 transition-transform duration-300">
                📝
              </div>
              <h3 className="text-2xl font-bold text-primary-text">Vocabulary Lists</h3>
            </div>
            <p className="text-secondary-text mb-6 text-lg">
              Create and manage your own vocabulary lists. Organize words by topic or difficulty.
            </p>
            <div className="flex items-center justify-between">
              <span className="text-secondary font-semibold group-hover:text-secondary-dark transition-colors duration-200">
                Explore Lists →
              </span>
              <div className="text-sm text-secondary/70">
                8 lists created
              </div>
            </div>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
          <div className="bg-surface rounded-xl p-6 text-center shadow-md border border-border">
            <div className="text-3xl font-bold text-primary mb-2">342</div>
            <div className="text-secondary-text">Words Learned</div>
          </div>
          <div className="bg-surface rounded-xl p-6 text-center shadow-md border border-border">
            <div className="text-3xl font-bold text-success mb-2">85%</div>
            <div className="text-secondary-text">Accuracy Rate</div>
          </div>
          <div className="bg-surface rounded-xl p-6 text-center shadow-md border border-border">
            <div className="text-3xl font-bold text-accent mb-2">12</div>
            <div className="text-secondary-text">Days Active</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;
