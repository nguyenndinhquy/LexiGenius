// Import Tailwind CSS
import './styles/tailwind.css';

// --- Data ---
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

// --- State ---
let currentCardIndex = 0;
let flashcards = [...vocabulary]; // Use a copy for shuffling

// --- DOM Elements ---
const homeSection = document.getElementById('home-section');
const flashcardsSection = document.getElementById('flashcards-section');
const vocabularySection = document.getElementById('vocabulary-section');
const mobileMenu = document.getElementById('mobile-menu');
const mobileMenuButton = document.getElementById('mobile-menu-button');
const flashcardElement = document.getElementById('flashcard');
const wordElement = document.getElementById('word');
const definitionElement = document.getElementById('definition');
const currentCardSpan = document.getElementById('current-card');
const totalCardsSpan = document.getElementById('total-cards');
const searchInput = document.getElementById('search-input');
const vocabularyList = document.getElementById('vocabulary-list');

// --- Navigation ---
function showSection(sectionToShow) {
    [homeSection, flashcardsSection, vocabularySection].forEach(section => {
        section.classList.add('hidden');
    });
    sectionToShow.classList.remove('hidden');
    mobileMenu.classList.add('hidden'); // Close mobile menu on navigation
}

function showHome() {
    showSection(homeSection);
}

function showFlashcards() {
    showSection(flashcardsSection);
    updateFlashcard();
}

function showVocabulary() {
    showSection(vocabularySection);
    renderVocabularyList(vocabulary);
}

// --- Flashcard Logic ---
function updateFlashcard() {
    const card = flashcards[currentCardIndex];
    wordElement.textContent = card.word;
    definitionElement.textContent = card.definition;
    currentCardSpan.textContent = currentCardIndex + 1;
    totalCardsSpan.textContent = flashcards.length;
    flashcardElement.classList.remove('card-flipped');
}

function flipCard() {
    flashcardElement.classList.toggle('card-flipped');
}

function nextCard() {
    currentCardIndex = (currentCardIndex + 1) % flashcards.length;
    updateFlashcard();
}

function previousCard() {
    currentCardIndex = (currentCardIndex - 1 + flashcards.length) % flashcards.length;
    updateFlashcard();
}

function shuffle() {
    for (let i = flashcards.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [flashcards[i], flashcards[j]] = [flashcards[j], flashcards[i]];
    }
    currentCardIndex = 0;
    updateFlashcard();
}

// --- Vocabulary List Logic ---
function renderVocabularyList(items) {
    vocabularyList.innerHTML = '';
    if (items.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `<td colspan="3" class="text-center text-slate-500 py-8 text-lg">No results found. Try a different search term.</td>`;
        vocabularyList.appendChild(row);
        return;
    }
    items.forEach((item, index) => {
        const row = document.createElement('tr');
        row.className = 'table-row-hover';
        row.innerHTML = `
            <td class="px-8 py-6 whitespace-nowrap">
                <div class="text-lg font-bold text-slate-900">${item.word}</div>
            </td>
            <td class="px-8 py-6">
                <div class="text-base text-slate-700 leading-relaxed">${item.definition}</div>
            </td>
            <td class="px-8 py-6">
                <div class="text-sm text-slate-600 italic leading-relaxed">"${item.example}"</div>
            </td>
        `;
        vocabularyList.appendChild(row);
    });
}

function handleSearch() {
    const query = searchInput.value.toLowerCase();
    const filtered = vocabulary.filter(item =>
        item.word.toLowerCase().includes(query) ||
        item.definition.toLowerCase().includes(query) ||
        item.example.toLowerCase().includes(query)
    );
    renderVocabularyList(filtered);
}

// --- Event Listeners ---
function setupEventListeners() {
    mobileMenuButton.addEventListener('click', () => {
        mobileMenu.classList.toggle('hidden');
    });

    searchInput.addEventListener('input', handleSearch);

    document.addEventListener('keydown', (event) => {
        if (!flashcardsSection.classList.contains('hidden')) {
            if (event.key === 'ArrowLeft') previousCard();
            if (event.key === 'ArrowRight') nextCard();
            if (event.key === ' ') {
                event.preventDefault();
                flipCard();
            }
        }
    });
}

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    showHome();
    setupEventListeners();
    // Initial render for vocabulary, can be hidden
    renderVocabularyList(vocabulary);
});

// --- Global Functions ---
// Make functions accessible from HTML onclick attributes
window.showHome = showHome;
window.showFlashcards = showFlashcards;
window.showVocabulary = showVocabulary;
window.flipCard = flipCard;
window.nextCard = nextCard;
window.previousCard = previousCard;
window.shuffle = shuffle;
