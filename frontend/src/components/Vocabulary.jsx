import React, { useState, useMemo, useEffect } from 'react';
import apiService from '../services/api';

const Vocabulary = () => {
  const [vocabulary, setVocabulary] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadVocabulary();
  }, []);

  const loadVocabulary = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiService.getVocabulary();
      setVocabulary(data);
    } catch (err) {
      setError('Failed to load vocabulary. Please try again.');
      console.error('Error loading vocabulary:', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredVocabulary = useMemo(() => {
    if (!searchTerm) return vocabulary;
    
    const query = searchTerm.toLowerCase();
    return vocabulary.filter(item =>
      item.word.toLowerCase().includes(query) ||
      item.definition.toLowerCase().includes(query) ||
      item.example.toLowerCase().includes(query)
    );
  }, [searchTerm, vocabulary]);

  const handleToggleMastery = async (id, currentStatus) => {
    try {
      await apiService.updateVocabulary(id, { is_mastered: !currentStatus });
      setVocabulary(vocab => 
        vocab.map(item => 
          item.id === id ? { ...item, is_mastered: !currentStatus } : item
        )
      );
    } catch (err) {
      console.error('Error updating mastery status:', err);
    }
  };

  if (loading) {
    return (
      <section className="flex-grow flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-secondary-text">Loading vocabulary...</p>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="flex-grow flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4">⚠️</div>
          <h3 className="text-2xl font-semibold text-primary-text mb-2">Error</h3>
          <p className="text-secondary-text mb-4">{error}</p>
          <button 
            onClick={loadVocabulary}
            className="bg-primary text-white px-6 py-2 rounded-lg hover:bg-primary-dark transition-colors"
          >
            Try Again
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="flex-grow">
      <div className="container mx-auto px-4 py-16">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12 animate-slide-up">
            <h2 className="text-5xl font-bold mb-4">
              <span className="bg-gradient-to-r from-secondary to-primary bg-clip-text text-transparent">
                Vocabulary Collection
              </span>
            </h2>
            <p className="text-xl text-secondary-text mb-6">
              Explore your vocabulary collection with examples and definitions
            </p>
            <div className="flex justify-center items-center space-x-6 text-sm text-secondary-text">
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-primary rounded-full"></div>
                <span>{vocabulary.length} words total</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-success rounded-full"></div>
                <span>{filteredVocabulary.length} showing</span>
              </div>
            </div>
          </div>
          
          <div className="mb-8">
            <div className="relative max-w-md mx-auto">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="w-5 h-5 text-secondary-text" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input 
                type="text" 
                placeholder="Search your vocabulary..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-3 rounded-xl border-2 border-border focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all duration-200 shadow-lg bg-surface"
              />
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredVocabulary.length === 0 ? (
              <div className="col-span-full text-center py-16">
                <div className="text-6xl mb-4">🔍</div>
                <h3 className="text-2xl font-semibold text-primary-text mb-2">No results found</h3>
                <p className="text-secondary-text">Try searching with different keywords</p>
              </div>
            ) : (
              filteredVocabulary.map((item, index) => (
                <div key={index} className="bg-surface rounded-2xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 border border-border hover:border-primary/30 group">
                  <div className="mb-4">
                    <h3 className="text-2xl font-bold text-primary-text group-hover:text-primary transition-colors duration-200">
                      {item.word}
                    </h3>
                  </div>
                  
                  <div className="mb-4">
                    <p className="text-secondary-text leading-relaxed">
                      {item.definition}
                    </p>
                  </div>
                  
                  <div className="border-t border-border pt-4">
                    <p className="text-sm text-secondary-text italic leading-relaxed">
                      <span className="font-medium">Example:</span> "{item.example}"
                    </p>
                  </div>
                  
                  <div className="mt-4 flex justify-between items-center">
                    <div className="flex items-center space-x-2">
                      <div className={`w-2 h-2 rounded-full ${item.is_mastered ? 'bg-success' : 'bg-accent'}`}></div>
                      <span className="text-xs text-secondary-text">
                        {item.is_mastered ? 'Mastered' : 'Learning'}
                      </span>
                    </div>
                    <button 
                      onClick={() => handleToggleMastery(item.id, item.is_mastered)}
                      className="text-primary hover:text-primary-dark transition-colors duration-200"
                      title={item.is_mastered ? 'Mark as learning' : 'Mark as mastered'}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
          
          {filteredVocabulary.length > 0 && (
            <div className="mt-12 text-center">
              <div className="inline-flex items-center space-x-6 bg-surface rounded-xl p-6 shadow-lg border border-border">
                <div className="text-center">
                  <div className="text-2xl font-bold text-primary">{filteredVocabulary.length}</div>
                  <div className="text-sm text-secondary-text">Words Shown</div>
                </div>
                <div className="h-8 w-px bg-border"></div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-success">{vocabulary.filter(item => item.is_mastered).length}</div>
                  <div className="text-sm text-secondary-text">Mastered</div>
                </div>
                <div className="h-8 w-px bg-border"></div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-accent">{vocabulary.filter(item => !item.is_mastered).length}</div>
                  <div className="text-sm text-secondary-text">Learning</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default Vocabulary;
