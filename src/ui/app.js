let currentSongId = null;
let allSongs = [];
let autoSaveTimeout = null;
let currentView = 'all-songs';

// Initialize app
document.addEventListener('DOMContentLoaded', async () => {
  await loadSongs();
  setupEventListeners();
});

// Load all songs
async function loadSongs() {
  allSongs = await window.api.getAllSongs();
  checkUnfinishedSongs();
  renderSongs(allSongs);
}

// Check for unfinished songs
function checkUnfinishedSongs() {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  
  const unfinished = allSongs.filter(s => {
    const updated = new Date(s.updated_at);
    return s.status === 'Draft' && updated < thirtyDaysAgo;
  });
  
  const banner = document.getElementById('unfinished-banner');
  if (unfinished.length > 0) {
    banner.textContent = `💡 ${unfinished.length} unfinished song${unfinished.length > 1 ? 's' : ''} waiting for you`;
    banner.style.display = 'block';
    banner.onclick = () => renderSongs(unfinished);
  } else {
    banner.style.display = 'none';
  }
}

// Render songs grid
function renderSongs(songs) {
  const grid = document.getElementById('songs-grid');
  grid.innerHTML = '';
  
  if (songs.length === 0) {
    grid.innerHTML = '<div style="grid-column: 1/-1; display: flex; align-items: center; justify-content: center; min-height: 550px; color: #999; font-size: 14px;">No songs yet. Create your first song!</div>';
    return;
  }
  
  songs.forEach(song => {
    const card = document.createElement('div');
    card.className = 'song-card';
    if (currentSongId === song.id) card.classList.add('selected');
    
    const preview = song.lyrics ? song.lyrics.substring(0, 100) : 'No lyrics yet...';
    const date = new Date(song.updated_at).toLocaleDateString();
    
    const favIcon = song.is_favorite ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="#FFC40C" stroke="#FFC40C" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>' : '';
    
    card.innerHTML = `
      <div class="song-card-header">
        <div class="song-card-title">${song.title}</div>
        <div class="song-card-favorite">${favIcon}</div>
      </div>
      <div class="song-card-meta">
        <span class="song-tag">${song.status}</span>
        ${song.mood ? `<span class="song-tag">${song.mood}</span>` : ''}
        ${song.genre ? `<span class="song-tag">${song.genre}</span>` : ''}
      </div>
      <div class="song-card-preview">${preview}</div>
      <div class="song-card-date">${date}</div>
    `;
    
    card.addEventListener('click', () => openSong(song.id));
    grid.appendChild(card);
  });
}

// Open song in editor
async function openSong(songId) {
  currentSongId = songId;
  const song = await window.api.getSong(songId);
  
  document.getElementById('song-title').value = song.title;
  document.getElementById('lyrics-editor').value = song.lyrics || '';
  document.getElementById('description-input').value = song.description || '';
  document.getElementById('status-select').value = song.status;
  document.getElementById('mood-input').value = song.mood || '';
  document.getElementById('genre-input').value = song.genre || '';
  document.getElementById('structure-input').value = song.structure || '';
  
  document.getElementById('editor-panel').style.display = 'flex';
  updateWordCount();
  renderSongs(allSongs);
  
  const favoriteBtn = document.getElementById('favorite-btn');
  favoriteBtn.innerHTML = song.is_favorite 
    ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="#FFC40C" stroke="#FFC40C" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'
    : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';
}

// Create new song
async function createNewSong() {
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.display = 'flex';
  modal.innerHTML = `
    <div class="modal-content" style="width: 500px; max-height: 600px;">
      <div class="modal-header">
        <h2>Create New Song</h2>
        <button class="close-modal" onclick="this.closest('.modal').remove()">✕</button>
      </div>
      <div style="padding: 24px; overflow-y: auto;">
        <div style="margin-bottom: 20px;">
          <label style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 8px; color: var(--text-primary);">Song Title *</label>
          <input type="text" id="new-song-title" placeholder="Enter song title..." style="width: 100%; padding: 12px; border: 1px solid var(--border-color); border-radius: 8px; font-size: 14px; outline: none; font-family: 'Consolas', monospace;" />
        </div>
        
        <div style="margin-bottom: 20px;">
          <label style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 8px; color: var(--text-primary);">Status</label>
          <select id="new-song-status" style="width: 100%; padding: 12px; border: 1px solid var(--border-color); border-radius: 8px; font-size: 14px; outline: none; background: var(--secondary-bg); font-family: 'Consolas', monospace;">
            <option value="Draft">Draft</option>
            <option value="In Progress">In Progress</option>
            <option value="Finished">Finished</option>
            <option value="Recorded">Recorded</option>
          </select>
        </div>
        
        <div style="margin-bottom: 20px;">
          <label style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 8px; color: var(--text-primary);">Mood</label>
          <input type="text" id="new-song-mood" placeholder="e.g., Sad, Love, Dark, Hype, Chill" style="width: 100%; padding: 12px; border: 1px solid var(--border-color); border-radius: 8px; font-size: 14px; outline: none; font-family: 'Consolas', monospace;" />
          <div style="margin-top: 8px; display: flex; gap: 6px; flex-wrap: wrap;">
            <button class="mood-tag" data-mood="Sad">Sad</button>
            <button class="mood-tag" data-mood="Love">Love</button>
            <button class="mood-tag" data-mood="Dark">Dark</button>
            <button class="mood-tag" data-mood="Hype">Hype</button>
            <button class="mood-tag" data-mood="Chill">Chill</button>
            <button class="mood-tag" data-mood="Emotional">Emotional</button>
          </div>
        </div>
        
        <div style="margin-bottom: 20px;">
          <label style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 8px; color: var(--text-primary);">Genre</label>
          <input type="text" id="new-song-genre" placeholder="e.g., Rap, Pop, Rock, R&B" style="width: 100%; padding: 12px; border: 1px solid var(--border-color); border-radius: 8px; font-size: 14px; outline: none; font-family: 'Consolas', monospace;" />
          <div style="margin-top: 8px; display: flex; gap: 6px; flex-wrap: wrap;">
            <button class="genre-tag" data-genre="Rap">Rap</button>
            <button class="genre-tag" data-genre="Pop">Pop</button>
            <button class="genre-tag" data-genre="Rock">Rock</button>
            <button class="genre-tag" data-genre="R&B">R&B</button>
            <button class="genre-tag" data-genre="Acoustic">Acoustic</button>
          </div>
        </div>
        
        <div style="margin-bottom: 20px;">
          <label style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 8px; color: var(--text-primary);">Initial Lyrics (Optional)</label>
          <textarea id="new-song-lyrics" placeholder="Start writing your lyrics..." style="width: 100%; height: 120px; padding: 12px; border: 1px solid var(--border-color); border-radius: 8px; font-size: 14px; outline: none; resize: vertical; font-family: 'Consolas', monospace; line-height: 1.6;"></textarea>
        </div>
        
        <div style="display: flex; gap: 12px;">
          <button id="create-song-btn" class="btn-primary" style="flex: 1;">Create Song</button>
          <button onclick="this.closest('.modal').remove()" class="btn-secondary" style="flex: 1;">Cancel</button>
        </div>
      </div>
    </div>
  `;
  
  document.body.appendChild(modal);
  
  document.getElementById('new-song-title').focus();
  
  document.querySelectorAll('.mood-tag').forEach(btn => {
    btn.style.cssText = 'padding: 6px 12px; border: 1px solid var(--border-color); background: var(--secondary-bg); border-radius: 6px; font-size: 12px; cursor: pointer; transition: all 0.2s;';
    btn.addEventListener('click', () => {
      document.getElementById('new-song-mood').value = btn.dataset.mood;
    });
  });
  
  document.querySelectorAll('.genre-tag').forEach(btn => {
    btn.style.cssText = 'padding: 6px 12px; border: 1px solid var(--border-color); background: var(--secondary-bg); border-radius: 6px; font-size: 12px; cursor: pointer; transition: all 0.2s;';
    btn.addEventListener('click', () => {
      document.getElementById('new-song-genre').value = btn.dataset.genre;
    });
  });
  
  document.getElementById('create-song-btn').addEventListener('click', async () => {
    const title = document.getElementById('new-song-title').value.trim() || 'Untitled Song';
    const status = document.getElementById('new-song-status').value;
    const mood = document.getElementById('new-song-mood').value.trim();
    const genre = document.getElementById('new-song-genre').value.trim();
    const lyrics = document.getElementById('new-song-lyrics').value.trim();
    
    const songId = await window.api.createSong({ title, lyrics, status, mood, genre });
    modal.remove();
    await loadSongs();
    openSong(songId);
  });
  
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });
}

// Auto-save song
function autoSaveSong() {
  if (!currentSongId) return;
  
  clearTimeout(autoSaveTimeout);
  autoSaveTimeout = setTimeout(async () => {
    const song = {
      title: document.getElementById('song-title').value,
      lyrics: document.getElementById('lyrics-editor').value,
      description: document.getElementById('description-input').value,
      structure: document.getElementById('structure-input').value,
      status: document.getElementById('status-select').value,
      mood: document.getElementById('mood-input').value,
      genre: document.getElementById('genre-input').value
    };
    
    await window.api.updateSong(currentSongId, song);
    await loadSongs();
    document.getElementById('last-saved').textContent = 'Auto-saved';
    setTimeout(() => {
      document.getElementById('last-saved').textContent = '';
    }, 2000);
  }, 1000);
}

// Count syllables in a word
function countSyllables(word) {
  word = word.toLowerCase().replace(/[^a-z]/g, '');
  if (word.length <= 3) return 1;
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '');
  word = word.replace(/^y/, '');
  const matches = word.match(/[aeiouy]{1,2}/g);
  return matches ? matches.length : 1;
}

// Update word count
function updateWordCount() {
  const lyrics = document.getElementById('lyrics-editor').value;
  const lines = lyrics.split('\n').filter(l => l.trim());
  const words = lyrics.trim() ? lyrics.trim().split(/\s+/).length : 0;
  const syllables = lyrics.trim().split(/\s+/).reduce((sum, w) => sum + countSyllables(w), 0);
  document.getElementById('word-count').textContent = `${words} words · ${lines.length} lines · ${syllables} syllables`;
}

// Add best line
async function addBestLine() {
  if (!currentSongId) return;
  
  const editor = document.getElementById('lyrics-editor');
  const selectedText = editor.value.substring(editor.selectionStart, editor.selectionEnd).trim();
  
  if (!selectedText) {
    showNotification('Please select a line or text first!');
    return;
  }
  
  await window.api.addBestLine(currentSongId, selectedText);
  showNotification('✨ Best line saved!');
}

// Manual save
async function manualSave() {
  if (!currentSongId) return;
  
  const song = {
    title: document.getElementById('song-title').value,
    lyrics: document.getElementById('lyrics-editor').value,
    description: document.getElementById('description-input').value,
    structure: document.getElementById('structure-input').value,
    status: document.getElementById('status-select').value,
    mood: document.getElementById('mood-input').value,
    genre: document.getElementById('genre-input').value
  };
  
  await window.api.updateSong(currentSongId, song);
  await loadSongs();
  document.getElementById('last-saved').textContent = 'Saved!';
  setTimeout(() => {
    document.getElementById('last-saved').textContent = '';
  }, 2000);
}

// Delete song
async function deleteSong() {
  if (!currentSongId) return;
  
  const song = await window.api.getSong(currentSongId);
  
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.display = 'flex';
  modal.innerHTML = `
    <div class="modal-content" style="width: 450px;">
      <div class="modal-header" style="border-bottom: none; padding-bottom: 0;">
        <h2 style="font-size: 20px;">Delete Song?</h2>
        <button class="close-modal" onclick="this.closest('.modal').remove()">✕</button>
      </div>
      <div style="padding: 0 24px 24px;">
        <div style="background: var(--secondary-bg); padding: 16px; border-radius: 10px; margin-bottom: 20px; border-left: 3px solid #ff4444;">
          <div style="font-size: 16px; font-weight: 600; color: var(--text-primary); margin-bottom: 4px;">${song.title}</div>
          <div style="font-size: 13px; color: var(--text-secondary);">This composed song will be permanently deleted</div>
        </div>
        <p style="color: var(--text-secondary); font-size: 14px; margin-bottom: 20px;">This action cannot be undone. All lyrics, versions, and metadata will be lost.</p>
        <div style="display: flex; gap: 12px;">
          <button id="confirm-delete-song-btn" class="btn-primary" style="flex: 1; background: #ff4444;">Delete Forever</button>
          <button onclick="this.closest('.modal').remove()" class="btn-secondary" style="flex: 1;">Keep Song</button>
        </div>
      </div>
    </div>
  `;
  
  document.body.appendChild(modal);
  
  document.getElementById('confirm-delete-song-btn').addEventListener('click', async () => {
    await window.api.deleteSong(currentSongId);
    document.getElementById('editor-panel').style.display = 'none';
    currentSongId = null;
    modal.remove();
    await loadSongs();
  });
  
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });
}

// Toggle favorite
async function toggleFavorite() {
  if (!currentSongId) return;
  
  const song = await window.api.toggleFavorite(currentSongId);
  const favoriteBtn = document.getElementById('favorite-btn');
  favoriteBtn.innerHTML = song.is_favorite 
    ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="#FFC40C" stroke="#FFC40C" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'
    : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';
  await loadSongs();
}

// Search songs
async function searchSongs(query) {
  if (!query.trim()) {
    renderSongs(allSongs);
    return;
  }
  
  const results = await window.api.searchSongs(query);
  renderSongs(results);
}

// Filter by tag
async function filterByTag(tagType, tagValue) {
  const results = await window.api.getSongsByTag(tagType, tagValue);
  renderSongs(results);
  document.getElementById('unfinished-banner').style.display = 'none';
}

// Show version history
async function showVersionHistory() {
  if (!currentSongId) return;
  
  const versions = await window.api.getVersions(currentSongId);
  const modal = document.getElementById('version-modal');
  const versionList = document.getElementById('version-list');
  
  versionList.innerHTML = '';
  
  if (versions.length === 0) {
    versionList.innerHTML = '<p style="color: #999; text-align: center;">No version history yet.</p>';
  } else {
    versions.forEach(version => {
      const item = document.createElement('div');
      item.className = 'version-item';
      const preview = version.lyrics.length > 300 ? version.lyrics.substring(0, 300) + '...' : version.lyrics;
      item.innerHTML = `
        <div class="version-date">${new Date(version.created_at).toLocaleString()}</div>
        <div class="version-preview">${preview}</div>
      `;
      item.addEventListener('click', async () => {
        if (confirm('Restore this version?')) {
          await window.api.restoreVersion(version.id);
          await openSong(currentSongId);
          modal.style.display = 'none';
        }
      });
      versionList.appendChild(item);
    });
  }
  
  modal.style.display = 'flex';
}

// Load favorites
async function loadFavorites() {
  const favorites = await window.api.getFavorites();
  renderSongs(favorites);
}

// Load ideas
async function loadIdeas() {
  const ideas = await window.api.getIdeas();
  const ideasSection = document.getElementById('ideas-section');
  
  ideasSection.innerHTML = `
    <div style="margin-bottom: 32px;">
      <div style="margin-bottom: 24px;">
        <h2 style="font-size: 26px; font-weight: 700; background: linear-gradient(135deg, #FFC40C, #1A1A1A); -webkit-background-clip: text; -webkit-text-fill-color: transparent; margin-bottom: 6px;">Progressing Ideas</h2>
        <p style="font-size: 14px; color: var(--text-secondary);">Capture your creative sparks and inspiration</p>
      </div>
      
      <div style="display: flex; gap: 16px; margin-bottom: 20px;">
        <div class="idea-stat-mini">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFC40C" stroke-width="2">
            <path d="M12 2a7 7 0 0 0-7 7c0 2.38 1.19 4.47 3 5.74V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.26c1.81-1.27 3-3.36 3-5.74a7 7 0 0 0-7-7z"/>
          </svg>
          <div>
            <div style="font-size: 20px; font-weight: 700; color: var(--text-primary);">${ideas.length}</div>
            <div style="font-size: 12px; color: var(--text-secondary);">Total Ideas</div>
          </div>
        </div>
        <div class="idea-stat-mini">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFC40C" stroke-width="2">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
          <div>
            <div style="font-size: 20px; font-weight: 700; color: var(--text-primary);">${ideas.length > 0 ? new Date(ideas[0].created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'N/A'}</div>
            <div style="font-size: 12px; color: var(--text-secondary);">Latest</div>
          </div>
        </div>
      </div>
      
      <button id="new-idea-btn" class="btn-primary" style="width: 100%; padding: 12px 24px; display: flex; align-items: center; justify-content: center; gap: 8px;">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
        New Idea
      </button>
    </div>
    
    <div id="ideas-grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 20px;">
      ${ideas.length === 0 ? `
        <div style="grid-column: 1/-1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 80px 20px; background: linear-gradient(135deg, #FFFEF5 0%, var(--primary-bg) 100%); border: 2px dashed var(--border-color); border-radius: var(--radius-lg);">
          <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="var(--border-color)" stroke-width="1.5" style="margin-bottom: 20px;">
            <path d="M12 2a7 7 0 0 0-7 7c0 2.38 1.19 4.47 3 5.74V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.26c1.81-1.27 3-3.36 3-5.74a7 7 0 0 0-7-7zM9 21a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1v-1H9v1z"/>
          </svg>
          <div style="font-size: 18px; font-weight: 600; margin-bottom: 8px; color: var(--text-primary);">No ideas yet</div>
          <div style="font-size: 14px; color: var(--text-secondary); margin-bottom: 20px;">Start capturing your creative sparks and inspiration</div>
          <button onclick="document.getElementById('new-idea-btn').click()" class="btn-primary" style="padding: 10px 20px;">Create Your First Idea</button>
        </div>
      ` : ''}
    </div>
  `;
  
  const ideasGrid = document.getElementById('ideas-grid');
  
  ideas.forEach((idea, index) => {
    const card = document.createElement('div');
    card.className = 'idea-card-modern';
    card.style.animationDelay = `${index * 0.05}s`;
    const date = new Date(idea.created_at);
    const timeAgo = getTimeAgo(date);
    
    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 16px;">
        <div style="display: flex; align-items: center; gap: 10px;">
          <div style="width: 40px; height: 40px; background: linear-gradient(135deg, #FFF9E6, #FFECB3); border-radius: 10px; display: flex; align-items: center; justify-content: center;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFC40C" stroke-width="2">
              <path d="M12 2a7 7 0 0 0-7 7c0 2.38 1.19 4.47 3 5.74V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.26c1.81-1.27 3-3.36 3-5.74a7 7 0 0 0-7-7z"/>
            </svg>
          </div>
          <div>
            <div style="font-size: 12px; font-weight: 600; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.5px;">Idea</div>
            <div style="font-size: 11px; color: var(--text-secondary);">${timeAgo}</div>
          </div>
        </div>
        <button class="delete-idea-btn" data-id="${idea.id}">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
          </svg>
        </button>
      </div>
      <div style="font-size: 14px; line-height: 1.8; color: var(--text-primary); white-space: pre-wrap; min-height: 60px;">${idea.content}</div>
      <div style="margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--border-color); display: flex; justify-content: between; align-items: center;">
        <div style="font-size: 11px; color: var(--text-secondary); display: flex; align-items: center; gap: 6px;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
          ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
        </div>
      </div>
    `;
    ideasGrid.appendChild(card);
  });
  
  document.getElementById('new-idea-btn').addEventListener('click', () => {
    showIdeaModal();
  });
  
  document.querySelectorAll('.delete-idea-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const id = e.currentTarget.dataset.id;
      showDeleteIdeaModal(id);
    });
  });
}

// Get time ago helper
function getTimeAgo(date) {
  const seconds = Math.floor((new Date() - date) / 1000);
  const intervals = {
    year: 31536000,
    month: 2592000,
    week: 604800,
    day: 86400,
    hour: 3600,
    minute: 60
  };
  
  for (const [unit, secondsInUnit] of Object.entries(intervals)) {
    const interval = Math.floor(seconds / secondsInUnit);
    if (interval >= 1) {
      return `${interval} ${unit}${interval > 1 ? 's' : ''} ago`;
    }
  }
  return 'Just now';
}

// Show idea modal
function showIdeaModal() {
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.display = 'flex';
  modal.innerHTML = `
    <div class="modal-content" style="width: 500px;">
      <div class="modal-header">
        <h2>Capture Your Idea</h2>
        <button class="close-modal" onclick="this.closest('.modal').remove()">✕</button>
      </div>
      <div style="padding: 24px;">
        <textarea id="idea-input" placeholder="Write your creative idea, lyric concept, or inspiration..." style="width: 100%; min-height: 150px; padding: 14px; border: 1px solid var(--border-color); border-radius: 10px; font-size: 14px; outline: none; resize: vertical; font-family: 'Consolas', monospace; line-height: 1.6; transition: all 0.3s ease;"></textarea>
        <div style="display: flex; gap: 12px; margin-top: 20px;">
          <button id="save-idea-btn" class="btn-primary" style="flex: 1;">Save Idea</button>
          <button onclick="this.closest('.modal').remove()" class="btn-secondary" style="flex: 1;">Cancel</button>
        </div>
      </div>
    </div>
  `;
  
  document.body.appendChild(modal);
  document.getElementById('idea-input').focus();
  
  document.getElementById('save-idea-btn').addEventListener('click', async () => {
    const content = document.getElementById('idea-input').value.trim();
    if (content) {
      await window.api.createIdea({ content });
      modal.remove();
      loadIdeas();
    }
  });
  
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });
}

// Show delete idea modal
function showDeleteIdeaModal(id) {
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.display = 'flex';
  modal.innerHTML = `
    <div class="modal-content" style="width: 400px;">
      <div class="modal-header" style="border-bottom: none; padding-bottom: 0;">
        <h2 style="font-size: 18px;">Delete Idea?</h2>
        <button class="close-modal" onclick="this.closest('.modal').remove()">✕</button>
      </div>
      <div style="padding: 0 24px 24px;">
        <p style="color: var(--text-secondary); font-size: 14px; margin-bottom: 20px;">This action cannot be undone.</p>
        <div style="display: flex; gap: 12px;">
          <button id="confirm-delete-btn" class="btn-primary" style="flex: 1; background: #ff4444;">Delete</button>
          <button onclick="this.closest('.modal').remove()" class="btn-secondary" style="flex: 1;">Cancel</button>
        </div>
      </div>
    </div>
  `;
  
  document.body.appendChild(modal);
  
  document.getElementById('confirm-delete-btn').addEventListener('click', async () => {
    await window.api.deleteIdea(parseInt(id));
    modal.remove();
    loadIdeas();
  });
  
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });
}

// Load statistics
async function loadStatistics() {
  const stats = await window.api.getStatistics();
  const statsSection = document.getElementById('statistics-section');
  
  const streak = await window.api.getWritingStreak();
  const bestLines = await window.api.getBestLines();
  
  statsSection.innerHTML = `
    <div style="margin-bottom: 30px;">
      <h2 style="font-size: 24px; font-weight: 700; margin-bottom: 20px; background: linear-gradient(135deg, #FFC40C, #1A1A1A); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">Your Writing Journey</h2>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px;">
        <div class="stat-card-modern">
          <div class="stat-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#FFC40C" stroke-width="2">
              <path d="M9 18V5l12-2v13M9 18c0 1.657-1.343 3-3 3s-3-1.343-3-3 1.343-3 3-3 3 1.343 3 3zm12-2c0 1.657-1.343 3-3 3s-3-1.343-3-3 1.343-3 3-3 3 1.343 3 3z"/>
            </svg>
          </div>
          <div class="stat-value-modern">${stats.totalSongs}</div>
          <div class="stat-label-modern">Total Songs</div>
        </div>
        
        <div class="stat-card-modern">
          <div class="stat-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#FFC40C" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>
            </svg>
          </div>
          <div class="stat-value-modern">${stats.totalWords.toLocaleString()}</div>
          <div class="stat-label-modern">Words Written</div>
        </div>
        
        <div class="stat-card-modern">
          <div class="stat-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#FFC40C" stroke-width="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
            </svg>
          </div>
          <div class="stat-value-modern">${streak.currentStreak}</div>
          <div class="stat-label-modern">Day Streak</div>
        </div>
        
        <div class="stat-card-modern">
          <div class="stat-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#FFC40C" stroke-width="2">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
            </svg>
          </div>
          <div class="stat-value-modern">${bestLines.length}</div>
          <div class="stat-label-modern">Best Lines</div>
        </div>
      </div>
    </div>
    
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 30px;">
      <div class="insight-card">
        <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 12px;">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFC40C" stroke-width="2">
            <circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>
          </svg>
          <h3 style="font-size: 14px; font-weight: 600; color: var(--text-primary);">Most Used Mood</h3>
        </div>
        <div style="font-size: 28px; font-weight: 700; color: var(--accent-yellow);">${stats.mostUsedMood}</div>
      </div>
      
      <div class="insight-card">
        <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 12px;">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFC40C" stroke-width="2">
            <path d="M9 18V5l12-2v13M9 18c0 1.657-1.343 3-3 3s-3-1.343-3-3 1.343-3 3-3 3 1.343 3 3zm12-2c0 1.657-1.343 3-3 3s-3-1.343-3-3 1.343-3 3-3 3 1.343 3 3z"/>
          </svg>
          <h3 style="font-size: 14px; font-weight: 600; color: var(--text-primary);">Most Used Genre</h3>
        </div>
        <div style="font-size: 28px; font-weight: 700; color: var(--accent-yellow);">${stats.mostUsedGenre}</div>
      </div>
    </div>
    
    <div class="best-lines-section">
      <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 20px;">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFC40C" stroke-width="2">
          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
        </svg>
        <h2 style="font-size: 20px; font-weight: 700; color: var(--text-primary);">Your Best Lines</h2>
      </div>
      <div style="max-height: 400px; overflow-y: auto;">
        ${bestLines.length > 0 ? bestLines.slice(0, 10).map(line => `
          <div class="best-line-item" style="display: flex; justify-content: space-between; align-items: start; gap: 12px;">
            <div style="flex: 1;">
              <div style="font-size: 14px; line-height: 1.7; color: var(--text-primary); margin-bottom: 8px;">${line.line_text}</div>
              <div style="display: flex; align-items: center; gap: 8px;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" stroke-width="2">
                  <path d="M9 18V5l12-2v13M9 18c0 1.657-1.343 3-3 3s-3-1.343-3-3 1.343-3 3-3 3 1.343 3 3zm12-2c0 1.657-1.343 3-3 3s-3-1.343-3-3 1.343-3 3-3 3 1.343 3 3z"/>
                </svg>
                <span style="font-size: 12px; color: var(--text-secondary);">${line.song_title || 'Unknown Song'}</span>
              </div>
            </div>
            <button class="delete-best-line-btn" data-id="${line.id}" style="background: transparent; border: none; cursor: pointer; padding: 6px; border-radius: 6px; transition: all 0.2s ease; color: var(--text-secondary);">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              </svg>
            </button>
          </div>
        `).join('') : '<div style="text-align: center; padding: 40px; color: var(--text-secondary); font-size: 14px;">No best lines saved yet. Select your favorite lyrics and save them!</div>'}
      </div>
    </div>
  `;
  
  document.querySelectorAll('.delete-best-line-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const id = e.currentTarget.dataset.id;
      const lineText = e.currentTarget.closest('.best-line-item').querySelector('div').textContent;
      
      const modal = document.createElement('div');
      modal.className = 'modal';
      modal.style.display = 'flex';
      modal.innerHTML = `
        <div class="modal-content" style="width: 450px;">
          <div class="modal-header" style="border-bottom: none; padding-bottom: 0;">
            <h2 style="font-size: 20px;">Delete Best Line?</h2>
            <button class="close-modal" onclick="this.closest('.modal').remove()">✕</button>
          </div>
          <div style="padding: 0 24px 24px;">
            <div style="background: var(--secondary-bg); padding: 16px; border-radius: 10px; margin-bottom: 20px; border-left: 3px solid #ff4444;">
              <div style="font-size: 14px; line-height: 1.7; color: var(--text-primary);">${lineText.substring(0, 100)}${lineText.length > 100 ? '...' : ''}</div>
            </div>
            <p style="color: var(--text-secondary); font-size: 14px; margin-bottom: 20px;">This best line will be permanently removed from your collection.</p>
            <div style="display: flex; gap: 12px;">
              <button id="confirm-delete-best-line-btn" class="btn-primary" style="flex: 1; background: #ff4444;">Delete</button>
              <button onclick="this.closest('.modal').remove()" class="btn-secondary" style="flex: 1;">Cancel</button>
            </div>
          </div>
        </div>
      `;
      
      document.body.appendChild(modal);
      
      document.getElementById('confirm-delete-best-line-btn').addEventListener('click', async () => {
        await window.api.deleteBestLine(parseInt(id));
        modal.remove();
        loadStatistics();
      });
      
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
      });
    });
  });
}

// Export backup
async function exportBackup() {
  const data = await window.api.exportBackup();
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `songs-backup-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// Import backup
async function importBackup() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';
  input.onchange = async (e) => {
    const file = e.target.files[0];
    const text = await file.text();
    try {
      await window.api.importBackup(text);
      showNotification('Backup imported successfully!');
      await loadSongs();
    } catch (error) {
      showNotification('Failed to import backup: ' + error.message);
    }
  };
  input.click();
}

// Switch views
function switchView(view) {
  currentView = view;
  
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.remove('active');
  });
  
  document.querySelector(`[data-view="${view}"]`).classList.add('active');
  
  document.getElementById('songs-grid').style.display = 'none';
  document.getElementById('ideas-section').style.display = 'none';
  document.getElementById('statistics-section').style.display = 'none';
  
  if (view === 'all-songs') {
    document.getElementById('songs-grid').style.display = 'grid';
    loadSongs();
  } else if (view === 'favorites') {
    document.getElementById('songs-grid').style.display = 'grid';
    loadFavorites();
  } else if (view === 'ideas') {
    document.getElementById('ideas-section').style.display = 'block';
    loadIdeas();
  } else if (view === 'statistics') {
    document.getElementById('statistics-section').style.display = 'block';
    loadStatistics();
  }
}

// Setup event listeners
function setupEventListeners() {
  document.getElementById('new-song-btn').addEventListener('click', createNewSong);
  document.getElementById('delete-btn').addEventListener('click', deleteSong);
  document.getElementById('favorite-btn').addEventListener('click', toggleFavorite);
  document.getElementById('versions-btn').addEventListener('click', showVersionHistory);
  document.getElementById('close-editor-btn').addEventListener('click', () => {
    document.getElementById('editor-panel').style.display = 'none';
    currentSongId = null;
  });
  
  document.getElementById('song-title').addEventListener('input', autoSaveSong);
  document.getElementById('lyrics-editor').addEventListener('input', () => {
    autoSaveSong();
    updateWordCount();
  });
  document.getElementById('status-select').addEventListener('change', autoSaveSong);
  document.getElementById('mood-input').addEventListener('input', autoSaveSong);
  document.getElementById('genre-input').addEventListener('input', autoSaveSong);
  document.getElementById('description-input').addEventListener('input', autoSaveSong);
  document.getElementById('structure-input').addEventListener('input', autoSaveSong);
  document.getElementById('manual-save-btn').addEventListener('click', manualSave);
  document.getElementById('add-best-line-btn').addEventListener('click', addBestLine);
  
  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('structure-input').value = btn.dataset.structure;
      autoSaveSong();
    });
  });
  
  document.getElementById('search-input').addEventListener('input', (e) => {
    searchSongs(e.target.value);
  });
  
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
      const view = e.currentTarget.dataset.view;
      switchView(view);
    });
  });
  
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const filterType = e.target.dataset.filter;
      const filterValue = e.target.dataset.value;
      filterByTag(filterType, filterValue);
    });
  });
  
  document.getElementById('export-btn').addEventListener('click', exportBackup);
  document.getElementById('import-btn').addEventListener('click', importBackup);
  
  document.querySelector('.close-modal').addEventListener('click', () => {
    document.getElementById('version-modal').style.display = 'none';
  });
  
  document.getElementById('version-modal').addEventListener('click', (e) => {
    if (e.target.id === 'version-modal') {
      document.getElementById('version-modal').style.display = 'none';
    }
  });
}

// Show notification
function showNotification(message) {
  const notification = document.createElement('div');
  notification.style.cssText = 'position: fixed; top: 20px; right: 20px; background: linear-gradient(135deg, #FFC40C, #FFD700); color: #1A1A1A; padding: 16px 24px; border-radius: 12px; font-size: 14px; font-weight: 600; box-shadow: 0 8px 24px rgba(0,0,0,0.15); z-index: 10000; animation: slideIn 0.3s ease;';
  notification.textContent = message;
  document.body.appendChild(notification);
  setTimeout(() => {
    notification.style.animation = 'slideOut 0.3s ease';
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}
