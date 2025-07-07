import React, { useState, useMemo } from 'react'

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

const Vocabulary = () => {
  const [searchTerm, setSearchTerm] = useState('')

  const filteredVocabulary = useMemo(() => {
    if (!searchTerm) return vocabulary
    
    const query = searchTerm.toLowerCase()
    return vocabulary.filter(item =>
      item.word.toLowerCase().includes(query) ||
      item.definition.toLowerCase().includes(query) ||
      item.example.toLowerCase().includes(query)
    )
  }, [searchTerm])

  return (
    <section className="bg-background flex-grow">
      <div className="container mx-auto px-4 py-16">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-4xl md:text-5xl font-bold text-primary-text mb-4">Vocabulary List</h2>
            <p className="text-lg text-secondary-text">
              Explore your vocabulary collection with examples and definitions.
            </p>
          </div>
          
          <div className="mb-8">
            <input 
              type="text" 
              placeholder="Search your vocabulary..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-neutral focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent transition-shadow duration-300 shadow-lg"
            />
          </div>
          
          <div className="bg-white rounded-lg shadow-md overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left">
                <thead className="bg-neutral/50 border-b border-neutral">
                  <tr>
                    <th className="px-6 py-4 text-sm font-semibold text-primary-text uppercase tracking-wider">
                      Word
                    </th>
                    <th className="px-6 py-4 text-sm font-semibold text-primary-text uppercase tracking-wider">
                      Definition
                    </th>
                    <th className="px-6 py-4 text-sm font-semibold text-primary-text uppercase tracking-wider">
                      Example
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral">
                  {filteredVocabulary.length === 0 ? (
                    <tr>
                      <td colSpan="3" className="text-center text-secondary-text py-8">
                        No results found.
                      </td>
                    </tr>
                  ) : (
                    filteredVocabulary.map((item, index) => (
                      <tr key={index} className="hover:bg-neutral/30 transition-colors duration-200">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="font-semibold text-primary-text">{item.word}</div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-secondary-text">{item.definition}</div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-secondary-text italic">"{item.example}"</div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Vocabulary
