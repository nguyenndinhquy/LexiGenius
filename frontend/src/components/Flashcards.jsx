import React, { useState, useEffect } from 'react';

const vocabulary = [
  { word: "Abundant", definition: "Existing in large quantities; plentiful.", example: "The country has an abundant supply of natural resources." },
  { word: "Diligent", definition: "Having or showing care and conscientiousness in one's work or duties.", example: "The diligent student spent hours preparing for the exam." },
  { word: "Eloquent", definition: "Fluent or persuasive in speaking or writing.", example: "She delivered an eloquent speech that moved the audience." },
  { word: "Resilient", definition: "Able to withstand or recover quickly from difficult conditions.", example: "Children are often more resilient than adults." },
  { word: "Vivid", definition: "Producing powerful feelings or strong, clear images in the mind.", example: "He gave a vivid description of the scene." },
  { word: "Meticulous", definition: "Showing great attention to detail; very careful and precise.", example: "The artist's work was meticulous, with every detail perfectly rendered." },
  { word: "Profound", definition: "Very great or intense; having or showing great knowledge or insight.", example: "The book contains profound truths about the nature of life." },
  { word: "Serene", definition: "Calm, peaceful, and untroubled; tranquil.", example: "The serene lake was a perfect spot for meditation." },
  { word: "Tenacious", definition: "Tending to keep a firm hold of something; not readily relinquishing a position, principle, or course of action.", example: "The tenacious reporter wouldn't give up on the story." },
  { word: "Versatile", definition: "Able to adapt or be adapted to many different functions or activities.", example: "The versatile actor could play any role, from comedy to drama." }
];

const Flashcards = () => {
  const [flashcards, setFlashcards] = useState([...vocabulary]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const currentCard = flashcards[currentIndex];

  const flipCard = () => {
    setIsFlipped(!isFlipped);
  };

  const nextCard = () => {
    setCurrentIndex((prevIndex) => (prevIndex + 1) % flashcards.length);
    setIsFlipped(false);
  };

  const previousCard = () => {
    setCurrentIndex((prevIndex) => (prevIndex - 1 + flashcards.length) % flashcards.length);
    setIsFlipped(false);
  };

  const shuffle = () => {
    const shuffled = [...flashcards];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    setFlashcards(shuffled);
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  useEffect(() => {
    const handleKeyPress = (event) => {
      if (event.key === 'ArrowLeft') {
        previousCard();
      } else if (event.key === 'ArrowRight') {
        nextCard();
      } else if (event.key === ' ') {
        event.preventDefault();
        flipCard();
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, []);

  return (
    <section className="flex-grow">
      <div className="container mx-auto px-4 py-16">
        <div className="text-center max-w-4xl mx-auto">
          <div className="mb-12 animate-slide-up">
            <h2 className="text-5xl font-bold mb-4">
              <span className="bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                Flashcards
              </span>
            </h2>
            <p className="text-secondary-text text-xl mb-6">
              Review and master new words with interactive flashcards
            </p>
            <div className="flex justify-center items-center space-x-6 text-sm text-secondary-text">
              <div className="flex items-center space-x-2">
                <kbd className="px-2 py-1 bg-neutral-light rounded text-xs">Space</kbd>
                <span>Flip card</span>
              </div>
              <div className="flex items-center space-x-2">
                <kbd className="px-2 py-1 bg-neutral-light rounded text-xs">←</kbd>
                <kbd className="px-2 py-1 bg-neutral-light rounded text-xs">→</kbd>
                <span>Navigate</span>
              </div>
            </div>
          </div>
          
          <div className="relative perspective-1000 h-96 mb-8">
            <div 
              className={`relative w-full h-full transition-transform duration-700 transform-style-preserve-3d cursor-pointer ${
                isFlipped ? '[transform:rotateY(180deg)]' : ''
              }`}
              onClick={flipCard}
            >
              <div className="absolute w-full h-full backface-hidden bg-gradient-to-br from-surface to-primary/10 rounded-2xl shadow-xl border-2 border-primary/20 p-10 flex flex-col justify-center items-center hover:shadow-2xl transition-shadow duration-300">
                <div className="text-6xl font-bold text-primary-text mb-4">{currentCard.word}</div>
                <div className="text-primary text-lg">Click to reveal definition</div>
              </div>
              
              <div className="absolute w-full h-full backface-hidden bg-gradient-to-br from-secondary to-primary text-white rounded-2xl shadow-xl p-10 flex flex-col justify-center items-center [transform:rotateY(180deg)]">
                <div className="text-2xl text-center leading-relaxed mb-4 font-medium">{currentCard.definition}</div>
                <div className="text-secondary-light text-lg italic border-t border-white/20 pt-4">
                  "{currentCard.example}"
                </div>
              </div>
            </div>
          </div>
          
          <div className="mb-8">
            <div className="flex justify-center items-center space-x-4 mb-4">
              <span className="text-lg font-semibold text-secondary-text">
                Card {currentIndex + 1} of {flashcards.length}
              </span>
            </div>
            <div className="w-full max-w-xs mx-auto bg-neutral-light rounded-full h-2">
              <div 
                className="bg-gradient-to-r from-primary to-secondary h-2 rounded-full transition-all duration-300"
                style={{ width: `${((currentIndex + 1) / flashcards.length) * 100}%` }}
              ></div>
            </div>
          </div>

          <div className="flex justify-center items-center space-x-4 flex-wrap gap-4">
            <button 
              onClick={previousCard}
              className="flex items-center space-x-2 bg-surface border-2 border-border text-primary-text px-6 py-3 rounded-xl font-semibold hover:bg-neutral-lighter hover:border-primary/30 transition-all duration-200 shadow-md hover:shadow-lg"
            >
              <span>←</span>
              <span>Previous</span>
            </button>
            
            <button 
              onClick={flipCard}
              className="flex items-center space-x-2 bg-gradient-to-r from-primary to-secondary text-white px-6 py-3 rounded-xl font-semibold hover:from-primary-dark hover:to-secondary-dark transition-all duration-200 shadow-md hover:shadow-lg"
            >
              <span>🔄</span>
              <span>Flip</span>
            </button>
            
            <button 
              onClick={nextCard}
              className="flex items-center space-x-2 bg-surface border-2 border-border text-primary-text px-6 py-3 rounded-xl font-semibold hover:bg-neutral-lighter hover:border-primary/30 transition-all duration-200 shadow-md hover:shadow-lg"
            >
              <span>Next</span>
              <span>→</span>
            </button>
            
            <button 
              onClick={shuffle}
              className="flex items-center space-x-2 bg-accent text-white px-6 py-3 rounded-xl font-semibold hover:bg-accent-dark transition-all duration-200 shadow-md hover:shadow-lg"
            >
              <span>🔀</span>
              <span>Shuffle</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Flashcards;
