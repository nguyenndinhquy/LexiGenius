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
    <section className="container mx-auto px-4 py-16 fade-in">
      <div className="text-center max-w-5xl mx-auto">
        <h2 className="text-4xl md:text-5xl font-bold text-gradient-teal mb-8">Vocabulary List</h2>
        <p className="text-xl text-slate-600 mb-12">
          Explore your complete vocabulary collection with examples and definitions
        </p>
        
        <div className="glass-effect rounded-3xl shadow-2xl p-8">
          <div className="mb-8">
            <input 
              type="text" 
              placeholder="Search vocabulary, definitions, or examples..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input-focus w-full px-6 py-4 bg-white/80 border-2 border-stone-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-teal-400 focus:border-transparent text-lg"
            />
          </div>
          
          <div className="overflow-x-auto rounded-2xl">
            <table className="min-w-full text-left">
              <thead className="bg-gradient-to-r from-teal-50 to-sky-50">
                <tr>
                  <th className="px-8 py-4 text-sm font-bold text-teal-800 uppercase tracking-wider rounded-tl-2xl">
                    Word
                  </th>
                  <th className="px-8 py-4 text-sm font-bold text-teal-800 uppercase tracking-wider">
                    Definition
                  </th>
                  <th className="px-8 py-4 text-sm font-bold text-teal-800 uppercase tracking-wider rounded-tr-2xl">
                    Example
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white/60 divide-y divide-stone-200">
                {filteredVocabulary.length === 0 ? (
                  <tr>
                    <td colSpan="3" className="text-center text-slate-500 py-8 text-lg">
                      No results found. Try a different search term.
                    </td>
                  </tr>
                ) : (
                  filteredVocabulary.map((item, index) => (
                    <tr key={index} className="table-row-hover">
                      <td className="px-8 py-6 whitespace-nowrap">
                        <div className="text-lg font-bold text-slate-900">{item.word}</div>
                      </td>
                      <td className="px-8 py-6">
                        <div className="text-base text-slate-700 leading-relaxed">{item.definition}</div>
                      </td>
                      <td className="px-8 py-6">
                        <div className="text-sm text-slate-600 italic leading-relaxed">"{item.example}"</div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Vocabulary
