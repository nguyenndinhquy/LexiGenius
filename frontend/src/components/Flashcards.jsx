import React, { useState, useEffect } from 'react'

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
]

const Flashcards = () => {
  const [flashcards, setFlashcards] = useState([...vocabulary])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isFlipped, setIsFlipped] = useState(false)

  const currentCard = flashcards[currentIndex]

  const flipCard = () => {
    setIsFlipped(!isFlipped)
  }

  const nextCard = () => {
    setCurrentIndex((prevIndex) => (prevIndex + 1) % flashcards.length)
    setIsFlipped(false)
  }

  const previousCard = () => {
    setCurrentIndex((prevIndex) => (prevIndex - 1 + flashcards.length) % flashcards.length)
    setIsFlipped(false)
  }

  const shuffle = () => {
    const shuffled = [...flashcards]
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    setFlashcards(shuffled)
    setCurrentIndex(0)
    setIsFlipped(false)
  }

  // Keyboard navigation
  useEffect(() => {
    const handleKeyPress = (event) => {
      if (event.key === 'ArrowLeft') {
        previousCard()
      } else if (event.key === 'ArrowRight') {
        nextCard()
      } else if (event.key === ' ') {
        event.preventDefault()
        flipCard()
      }
    }

    window.addEventListener('keydown', handleKeyPress)
    return () => window.removeEventListener('keydown', handleKeyPress)
  }, [])

  return (
    <section className="bg-background flex-grow">
      <div className="container mx-auto px-4 py-16">
        <div className="text-center max-w-3xl mx-auto">
          <h2 className="text-4xl md:text-5xl font-bold text-primary-text mb-4">Flashcards</h2>
          <p className="text-secondary-text mb-8">Review and master new words with interactive flashcards.</p>
          
          <div className="relative perspective-1000 h-80 mb-8">
            <div 
              className={`relative w-full h-full transition-transform duration-700 transform-style-preserve-3d cursor-pointer ${
                isFlipped ? '[transform:rotateY(180deg)]' : ''
              }`}
              onClick={flipCard}
            >
              {/* Front of card */}
              <div className="absolute w-full h-full backface-hidden bg-white rounded-2xl shadow-lg p-10 flex flex-col justify-center items-center">
                <div className="text-5xl font-bold text-primary-text">{currentCard.word}</div>
              </div>
              
              {/* Back of card */}
              <div className="absolute w-full h-full backface-hidden bg-accent text-white rounded-2xl p-10 flex flex-col justify-center items-center [transform:rotateY(180deg)]">
                <div className="text-2xl text-center leading-relaxed">{currentCard.definition}</div>
              </div>
            </div>
          </div>
          
          <div className="flex justify-center items-center space-x-4 mb-8">
            <span className="text-lg font-semibold text-secondary-text">
              Card {currentIndex + 1} of {flashcards.length}
            </span>
          </div>

          <div className="flex justify-center items-center space-x-4">
            <button 
              onClick={previousCard}
              className="font-semibold py-2 px-4 rounded-lg shadow-md transition-all duration-300 ease-in-out bg-white text-accent border border-accent hover:bg-accent hover:text-white"
            >
              &larr; Previous
            </button>
            <button 
              onClick={nextCard}
              className="font-semibold py-2 px-4 rounded-lg shadow-md transition-all duration-300 ease-in-out bg-white text-accent border border-accent hover:bg-accent hover:text-white"
            >
              Next &rarr;
            </button>
            <button 
              onClick={shuffle}
              className="font-semibold py-2 px-4 rounded-lg shadow-md transition-all duration-300 ease-in-out bg-accent text-white hover:bg-opacity-90 hover:shadow-lg"
            >
              Shuffle
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Flashcards
