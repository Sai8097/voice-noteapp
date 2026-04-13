// App State
let notes = JSON.parse(localStorage.getItem('vocalnotes_data')) || [];
let isRecording = false;
let recognition = null;

// DOM Elements
const noteInput = document.getElementById('noteInput');
const micBtn = document.getElementById('micBtn');
const addBtn = document.getElementById('addBtn');
const recordingStatus = document.getElementById('recordingStatus');
const notesContainer = document.getElementById('notesContainer');
const emptyState = document.getElementById('emptyState');
const noteCount = document.getElementById('noteCount');
const searchInput = document.getElementById('searchInput');

// Initialize App
function init() {
    setupSpeechRecognition();
    renderNotes();
    setupEventListeners();
}

// Setup Speech Recognition (Web Speech API)
function setupSpeechRecognition() {
    // Check for browser support
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
            isRecording = true;
            micBtn.classList.add('recording');
            micBtn.innerHTML = '<i class="fa-solid fa-stop"></i>';
            recordingStatus.innerHTML = '<span class="recording-text">Listening...</span>';
            noteInput.placeholder = "Listening... Speak your note.";
        };

        recognition.onresult = (event) => {
            let interimTranscript = '';
            let finalTranscript = '';

            for (let i = event.resultIndex; i < event.results.length; i++) {
                const transcript = event.results[i][0].transcript;
                if (event.results[i].isFinal) {
                    finalTranscript += transcript + ' ';
                } else {
                    interimTranscript += transcript;
                }
            }

            // Append final transcript
            if (finalTranscript) {
                // Determine if we append or replace (if input was empty, replace)
                const currentVal = noteInput.value.trim();
                const newVal = currentVal ? `${currentVal} ${finalTranscript.trim()}` : finalTranscript.trim();
                noteInput.value = newVal;
                // Auto capitalize first letter
                noteInput.value = noteInput.value.charAt(0).toUpperCase() + noteInput.value.slice(1);
            }
            
            toggleAddButton();
        };

        recognition.onerror = (event) => {
            console.error("Speech recognition error", event.error);
            stopRecording();
            recordingStatus.innerText = `Error: ${event.error}. Try typing instead.`;
            setTimeout(() => { if(!isRecording) recordingStatus.innerText = ''; }, 3000);
        };

        recognition.onend = () => {
            // Automatically restarts if we didn't explicitly stop it, but for a notes app, 
            // usually better to stop on end to give control to the user.
            stopRecording();
        };
    } else {
        micBtn.style.display = 'none'; // Hide mic if not supported
        recordingStatus.innerText = "Speech recognition is not supported in your browser. (Try Chrome or Edge)";
    }
}

// Event Listeners
function setupEventListeners() {
    // Mic Button
    micBtn.addEventListener('click', () => {
        if (isRecording) {
            stopRecording();
        } else {
            startRecording();
        }
    });

    // Input changes (show/hide add button)
    noteInput.addEventListener('input', toggleAddButton);

    // Add Button
    addBtn.addEventListener('click', () => {
        if(isRecording) stopRecording();
        addNote();
    });

    // Enter key to add (if Shift is not pressed)
    noteInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if(isRecording) stopRecording();
            addNote();
        }
    });

    // Search input
    searchInput.addEventListener('input', (e) => {
        renderNotes(e.target.value);
    });
}

function startRecording() {
    if (!recognition) return;
    try {
        recognition.start();
    } catch(e) {
        console.error("Could not start recognition:", e);
    }
}

function stopRecording() {
    if (!recognition) return;
    isRecording = false;
    try {
        recognition.stop();
    } catch(e){}
    
    micBtn.classList.remove('recording');
    micBtn.innerHTML = '<i class="fa-solid fa-microphone"></i>';
    recordingStatus.innerText = '';
    noteInput.placeholder = "Start speaking or typing your note here...";
    toggleAddButton();
}

function toggleAddButton() {
    if (noteInput.value.trim().length > 0) {
        addBtn.classList.remove('hidden');
    } else {
        addBtn.classList.add('hidden');
    }
}

function addNote() {
    const text = noteInput.value.trim();
    if (!text) return;

    const newNote = {
        id: Date.now().toString(),
        text: text,
        timestamp: new Date().toISOString()
    };

    notes.unshift(newNote); // Add to beginning
    saveNotes();
    
    noteInput.value = '';
    toggleAddButton();
    renderNotes(searchInput.value);
}

function deleteNote(id) {
    notes = notes.filter(note => note.id !== id);
    saveNotes();
    renderNotes(searchInput.value);
}

function toggleEdit(id, cardElement) {
    const contentSpan = cardElement.querySelector('.note-content');
    const editBtn = cardElement.querySelector('.edit-btn');
    
    const isEditing = contentSpan.getAttribute('contenteditable') === 'true';
    
    if (isEditing) {
        // Save
        contentSpan.setAttribute('contenteditable', 'false');
        editBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
        editBtn.classList.remove('save-btn');
        editBtn.title = 'Edit';
        
        let newText = contentSpan.innerText.trim();
        if(newText === '') {
            deleteNote(id);
            return;
        }
        
        const noteIndex = notes.findIndex(n => n.id === id);
        if(noteIndex > -1) {
            notes[noteIndex].text = newText;
            notes[noteIndex].edited = true;
            saveNotes();
            renderNotes(searchInput.value);
        }
    } else {
        // Edit
        contentSpan.setAttribute('contenteditable', 'true');
        contentSpan.focus();
        editBtn.innerHTML = '<i class="fa-solid fa-check"></i>';
        editBtn.classList.add('save-btn');
        editBtn.title = 'Save';
        
        // Move cursor to end
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(contentSpan);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
        
        // Prevent enter from making newlines, instead save
        contentSpan.addEventListener('keydown', function enterHandler(e) {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                contentSpan.removeEventListener('keydown', enterHandler);
                toggleEdit(id, cardElement);
            }
        });
    }
}

function saveNotes() {
    localStorage.setItem('vocalnotes_data', JSON.stringify(notes));
}

function renderNotes(filterText = '') {
    notesContainer.innerHTML = '';
    
    const filteredNotes = notes.filter(note => 
        note.text.toLowerCase().includes(filterText.toLowerCase())
    );

    noteCount.innerText = `${filteredNotes.length} Note${filteredNotes.length !== 1 ? 's' : ''}`;

    if (filteredNotes.length === 0) {
        notesContainer.classList.add('hidden');
        emptyState.classList.remove('hidden');
        if(filterText) {
            emptyState.innerHTML = '<i class="fa-solid fa-search"></i><p>No notes match your search.</p>';
        } else {
            emptyState.innerHTML = '<i class="fa-regular fa-note-sticky"></i><p>No notes found. Create your first note above!</p>';
        }
        return;
    }

    notesContainer.classList.remove('hidden');
    emptyState.classList.add('hidden');

    filteredNotes.forEach(note => {
        const date = new Date(note.timestamp);
        const dateStr = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
        const timeStr = date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

        const card = document.createElement('div');
        card.className = 'note-card';
        card.innerHTML = `
            <div class="note-content">${escapeHTML(note.text)}</div>
            <div class="note-footer">
                <span class="note-date">${dateStr} &bull; ${timeStr} ${note.edited ? '(edited)' : ''}</span>
                <div class="note-actions">
                    <button class="icon-btn edit-btn" title="Edit"><i class="fa-solid fa-pen"></i></button>
                    <button class="icon-btn delete-btn" title="Delete"><i class="fa-solid fa-trash"></i></button>
                </div>
            </div>
        `;

        // Event Listeners for actions
        const deleteBtn = card.querySelector('.delete-btn');
        deleteBtn.addEventListener('click', () => {
            // Optional: add a slight slide-out animation before deleting
            card.style.transform = 'scale(0.9)';
            card.style.opacity = '0';
            setTimeout(() => deleteNote(note.id), 200);
        });

        const editBtn = card.querySelector('.edit-btn');
        editBtn.addEventListener('click', () => toggleEdit(note.id, card));

        notesContainer.appendChild(card);
    });
}

// Utility to prevent XSS
function escapeHTML(str) {
    const div = document.createElement('div');
    div.innerText = str;
    return div.innerHTML;
}

// Start
init();
