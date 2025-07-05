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
    <section className="container mx-auto px-4 py-16 fade-in">
      <div className="text-center max-w-3xl mx-auto">
        <h2 className="text-4xl md:text-5xl font-bold text-gradient-teal mb-8">English Flashcards</h2>
        <div className="glass-effect rounded-full p-3 mb-10 inline-block">
          <span className="text-lg font-semibold text-teal-800 px-6">
            Card <span className="text-teal-600">{currentIndex + 1}</span> of <span className="text-teal-600">{flashcards.length}</span>
          </span>
        </div>
        
        <div className="relative perspective-1000 mb-10">
          <div 
            className={`flashcard-3d relative w-full h-80 transition-transform duration-700 transform-style-preserve-3d cursor-pointer ${
              isFlipped ? 'card-flipped' : ''
            }`}
            onClick={flipCard}
          >
            {/* Front of card */}
            <div className="absolute w-full h-full backface-hidden glass-effect rounded-3xl shadow-2xl p-10 flex flex-col justify-center items-center border-2 border-teal-200">
              <div className="text-5xl font-bold text-slate-800 mb-4">{currentCard.word}</div>
              <div className="text-sm text-slate-500 mt-4">Click to flip</div>
            </div>
            
            {/* Back of card */}
            <div className="absolute w-full h-full backface-hidden bg-gradient-to-br from-teal-500 to-teal-600 text-white rounded-3xl shadow-2xl p-10 flex flex-col justify-center items-center transform rotate-y-180 border-2 border-teal-400">
              <div className="text-2xl text-center leading-relaxed">{currentCard.definition}</div>
              <div className="text-sm text-teal-100 mt-4">Click to flip back</div>
            </div>
          </div>
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-2xl mx-auto">
          <button 
            onClick={previousCard}
            className="btn-minimal bg-white/80 hover:bg-white text-slate-700 font-semibold rounded-xl px-6 py-3 shadow-lg border border-stone-200"
          >
            ← Previous
          </button>
          <button 
            onClick={flipCard}
            className="btn-minimal bg-gradient-to-r from-teal-500 to-teal-600 hover:from-teal-600 hover:to-teal-700 text-white font-semibold rounded-xl px-6 py-3 shadow-lg"
          >
            Flip Card
          </button>
          <button 
            onClick={nextCard}
            className="btn-minimal bg-white/80 hover:bg-white text-slate-700 font-semibold rounded-xl px-6 py-3 shadow-lg border border-stone-200"
          >
            Next →
          </button>
          <button 
            onClick={shuffle}
            className="btn-minimal bg-gradient-to-r from-lime-500 to-lime-600 hover:from-lime-600 hover:to-lime-700 text-white font-semibold rounded-xl px-6 py-3 shadow-lg"
          >
            🔀 Shuffle
          </button>
        </div>
      </div>
    </section>
  )
}

export default Flashcards
