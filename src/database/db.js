const initSqlJs = require('sql.js');
const path = require('path');
const { app } = require('electron');
const fs = require('fs');

class SongsDatabase {
  constructor() {
    this.dbPath = path.join(app.getPath('userData'), 'songs.db');
    this.db = null;
    this.initPromise = this.init();
  }

  async init() {
    const SQL = await initSqlJs();
    
    if (fs.existsSync(this.dbPath)) {
      const buffer = fs.readFileSync(this.dbPath);
      this.db = new SQL.Database(buffer);
    } else {
      this.db = new SQL.Database();
    }
    
    this.initTables();
    this.save();
  }

  save() {
    const data = this.db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(this.dbPath, buffer);
  }

  initTables() {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS songs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        lyrics TEXT,
        description TEXT,
        structure TEXT,
        status TEXT DEFAULT 'Draft',
        mood TEXT,
        genre TEXT,
        audio_path TEXT,
        is_favorite INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS versions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        song_id INTEGER NOT NULL,
        lyrics TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (song_id) REFERENCES songs(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS highlights (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        song_id INTEGER NOT NULL,
        line_text TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (song_id) REFERENCES songs(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS ideas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        content TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS best_lines (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        song_id INTEGER,
        line_text TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (song_id) REFERENCES songs(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS writing_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL UNIQUE,
        words_written INTEGER DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_songs_status ON songs(status);
      CREATE INDEX IF NOT EXISTS idx_songs_favorite ON songs(is_favorite);
      CREATE INDEX IF NOT EXISTS idx_versions_song ON versions(song_id);
      CREATE INDEX IF NOT EXISTS idx_highlights_song ON highlights(song_id);
    `);
  }

  async getAllSongs() {
    await this.initPromise;
    const result = this.db.exec('SELECT * FROM songs ORDER BY updated_at DESC');
    return result[0] ? this.rowsToObjects(result[0]) : [];
  }

  async getSong(id) {
    await this.initPromise;
    const result = this.db.exec('SELECT * FROM songs WHERE id = ?', [id]);
    return result[0] ? this.rowsToObjects(result[0])[0] : null;
  }

  async createSong(song) {
    await this.initPromise;
    this.db.run(
      'INSERT INTO songs (title, lyrics, description, structure, status, mood, genre) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [song.title || 'Untitled', song.lyrics || '', song.description || '', song.structure || '', song.status || 'Draft', song.mood || '', song.genre || '']
    );
    const result = this.db.exec('SELECT last_insert_rowid() as id');
    this.save();
    return result[0].values[0][0];
  }

  async updateSong(id, song) {
    await this.initPromise;
    const current = await this.getSong(id);
    if (current && current.lyrics !== song.lyrics) {
      await this.saveVersion(id, current.lyrics);
    }
    
    this.db.run(
      'UPDATE songs SET title = ?, lyrics = ?, description = ?, structure = ?, status = ?, mood = ?, genre = ?, audio_path = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [song.title, song.lyrics, song.description || '', song.structure || '', song.status, song.mood, song.genre, song.audio_path || '', id]
    );
    this.save();
    return await this.getSong(id);
  }

  async deleteSong(id) {
    await this.initPromise;
    this.db.run('DELETE FROM songs WHERE id = ?', [id]);
    this.save();
    return true;
  }

  async searchSongs(query) {
    await this.initPromise;
    const searchTerm = `%${query}%`;
    const result = this.db.exec(
      'SELECT * FROM songs WHERE title LIKE ? OR lyrics LIKE ? OR mood LIKE ? OR genre LIKE ? OR status LIKE ? ORDER BY updated_at DESC',
      [searchTerm, searchTerm, searchTerm, searchTerm, searchTerm]
    );
    return result[0] ? this.rowsToObjects(result[0]) : [];
  }

  async getSongsByTag(tagType, tagValue) {
    await this.initPromise;
    let result;
    if (tagType === 'mood') {
      result = this.db.exec('SELECT * FROM songs WHERE mood LIKE ? ORDER BY updated_at DESC', [`%${tagValue}%`]);
    } else if (tagType === 'genre') {
      result = this.db.exec('SELECT * FROM songs WHERE genre LIKE ? ORDER BY updated_at DESC', [`%${tagValue}%`]);
    } else if (tagType === 'status') {
      result = this.db.exec('SELECT * FROM songs WHERE status = ? ORDER BY updated_at DESC', [tagValue]);
    }
    return result && result[0] ? this.rowsToObjects(result[0]) : [];
  }

  async toggleFavorite(id) {
    await this.initPromise;
    this.db.run('UPDATE songs SET is_favorite = NOT is_favorite WHERE id = ?', [id]);
    this.save();
    return await this.getSong(id);
  }

  async getFavorites() {
    await this.initPromise;
    const result = this.db.exec('SELECT * FROM songs WHERE is_favorite = 1 ORDER BY updated_at DESC');
    return result[0] ? this.rowsToObjects(result[0]) : [];
  }

  async saveVersion(songId, lyrics) {
    await this.initPromise;
    this.db.run('INSERT INTO versions (song_id, lyrics) VALUES (?, ?)', [songId, lyrics]);
    this.save();
  }

  async getVersions(songId) {
    await this.initPromise;
    const result = this.db.exec('SELECT * FROM versions WHERE song_id = ? ORDER BY created_at DESC', [songId]);
    return result[0] ? this.rowsToObjects(result[0]) : [];
  }

  async restoreVersion(versionId) {
    await this.initPromise;
    const result = this.db.exec('SELECT * FROM versions WHERE id = ?', [versionId]);
    if (result[0]) {
      const version = this.rowsToObjects(result[0])[0];
      const song = await this.getSong(version.song_id);
      await this.updateSong(version.song_id, { ...song, lyrics: version.lyrics });
      return version;
    }
    return null;
  }

  async getIdeas() {
    await this.initPromise;
    const result = this.db.exec('SELECT * FROM ideas ORDER BY updated_at DESC');
    return result[0] ? this.rowsToObjects(result[0]) : [];
  }

  async createIdea(idea) {
    await this.initPromise;
    this.db.run('INSERT INTO ideas (content) VALUES (?)', [idea.content]);
    const result = this.db.exec('SELECT last_insert_rowid() as id');
    this.save();
    return result[0].values[0][0];
  }

  async updateIdea(id, idea) {
    await this.initPromise;
    this.db.run('UPDATE ideas SET content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [idea.content, id]);
    this.save();
  }

  async deleteIdea(id) {
    await this.initPromise;
    this.db.run('DELETE FROM ideas WHERE id = ?', [id]);
    this.save();
  }

  async getStatistics() {
    await this.initPromise;
    const totalResult = this.db.exec('SELECT COUNT(*) as count FROM songs');
    const totalSongs = totalResult[0].values[0][0];
    
    const wordsResult = this.db.exec('SELECT SUM(LENGTH(lyrics) - LENGTH(REPLACE(lyrics, " ", "")) + 1) as count FROM songs');
    const totalWords = wordsResult[0] && wordsResult[0].values[0][0] ? wordsResult[0].values[0][0] : 0;
    
    const moodResult = this.db.exec('SELECT mood, COUNT(*) as count FROM songs WHERE mood != "" GROUP BY mood ORDER BY count DESC LIMIT 1');
    const mostUsedMood = moodResult[0] && moodResult[0].values[0] ? moodResult[0].values[0][0] : 'N/A';
    
    const genreResult = this.db.exec('SELECT genre, COUNT(*) as count FROM songs WHERE genre != "" GROUP BY genre ORDER BY count DESC LIMIT 1');
    const mostUsedGenre = genreResult[0] && genreResult[0].values[0] ? genreResult[0].values[0][0] : 'N/A';
    
    return { totalSongs, totalWords, mostUsedMood, mostUsedGenre };
  }

  async exportBackup() {
    await this.initPromise;
    const songs = await this.getAllSongs();
    const ideas = await this.getIdeas();
    const versionsResult = this.db.exec('SELECT * FROM versions');
    const versions = versionsResult[0] ? this.rowsToObjects(versionsResult[0]) : [];
    const highlightsResult = this.db.exec('SELECT * FROM highlights');
    const highlights = highlightsResult[0] ? this.rowsToObjects(highlightsResult[0]) : [];
    
    return JSON.stringify({ songs, ideas, versions, highlights }, null, 2);
  }

  async importBackup(jsonData) {
    await this.initPromise;
    const data = JSON.parse(jsonData);
    
    try {
      if (data.songs) {
        data.songs.forEach(song => {
          this.db.run(
            'INSERT INTO songs (title, lyrics, status, mood, genre, is_favorite, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [song.title, song.lyrics, song.status, song.mood, song.genre, song.is_favorite, song.created_at, song.updated_at]
          );
        });
      }
      
      if (data.ideas) {
        data.ideas.forEach(idea => {
          this.db.run('INSERT INTO ideas (content, created_at, updated_at) VALUES (?, ?, ?)',
            [idea.content, idea.created_at, idea.updated_at]);
        });
      }
      
      this.save();
      return true;
    } catch (error) {
      throw error;
    }
  }

  async addHighlight(songId, lineText) {
    await this.initPromise;
    this.db.run('INSERT INTO highlights (song_id, line_text) VALUES (?, ?)', [songId, lineText]);
    const result = this.db.exec('SELECT last_insert_rowid() as id');
    this.save();
    return result[0].values[0][0];
  }

  async getHighlights(songId) {
    await this.initPromise;
    const result = this.db.exec('SELECT * FROM highlights WHERE song_id = ? ORDER BY created_at DESC', [songId]);
    return result[0] ? this.rowsToObjects(result[0]) : [];
  }

  async removeHighlight(highlightId) {
    await this.initPromise;
    this.db.run('DELETE FROM highlights WHERE id = ?', [highlightId]);
    this.save();
  }

  async addBestLine(songId, lineText) {
    await this.initPromise;
    this.db.run('INSERT INTO best_lines (song_id, line_text) VALUES (?, ?)', [songId, lineText]);
    const result = this.db.exec('SELECT last_insert_rowid() as id');
    this.save();
    return result[0].values[0][0];
  }

  async getBestLines() {
    await this.initPromise;
    const result = this.db.exec('SELECT bl.*, s.title as song_title FROM best_lines bl LEFT JOIN songs s ON bl.song_id = s.id ORDER BY bl.created_at DESC');
    return result[0] ? this.rowsToObjects(result[0]) : [];
  }

  async deleteBestLine(id) {
    await this.initPromise;
    this.db.run('DELETE FROM best_lines WHERE id = ?', [id]);
    this.save();
  }

  async recordWritingSession(wordsWritten) {
    await this.initPromise;
    const today = new Date().toISOString().split('T')[0];
    this.db.run(
      'INSERT INTO writing_sessions (date, words_written) VALUES (?, ?) ON CONFLICT(date) DO UPDATE SET words_written = words_written + ?',
      [today, wordsWritten, wordsWritten]
    );
    this.save();
  }

  async getWritingStreak() {
    await this.initPromise;
    const result = this.db.exec('SELECT * FROM writing_sessions ORDER BY date DESC');
    const sessions = result[0] ? this.rowsToObjects(result[0]) : [];
    
    if (sessions.length === 0) return { currentStreak: 0, longestStreak: 0, totalDays: 0 };
    
    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 0;
    const today = new Date().toISOString().split('T')[0];
    
    for (let i = 0; i < sessions.length; i++) {
      const sessionDate = new Date(sessions[i].date);
      const expectedDate = new Date(today);
      expectedDate.setDate(expectedDate.getDate() - i);
      
      if (sessions[i].date === expectedDate.toISOString().split('T')[0]) {
        tempStreak++;
        if (i === 0 || currentStreak > 0) currentStreak++;
      } else {
        break;
      }
    }
    
    longestStreak = tempStreak;
    
    return { currentStreak, longestStreak, totalDays: sessions.length };
  }

  rowsToObjects(result) {
    const columns = result.columns;
    return result.values.map(row => {
      const obj = {};
      columns.forEach((col, i) => {
        obj[col] = row[i];
      });
      return obj;
    });
  }
}

module.exports = SongsDatabase;
