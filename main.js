const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const Database = require('./src/database/db');

let mainWindow;
let db;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    backgroundColor: '#FFFFFF',
    title: 'My Composed Songs'
  });

  mainWindow.loadFile('src/ui/index.html');
  
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  db = new Database();
  await db.initPromise;
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC Handlers
ipcMain.handle('get-all-songs', () => db.getAllSongs());
ipcMain.handle('get-song', (event, id) => db.getSong(id));
ipcMain.handle('create-song', (event, song) => db.createSong(song));
ipcMain.handle('update-song', (event, id, song) => db.updateSong(id, song));
ipcMain.handle('delete-song', (event, id) => db.deleteSong(id));
ipcMain.handle('search-songs', (event, query) => db.searchSongs(query));
ipcMain.handle('get-songs-by-tag', (event, tagType, tagValue) => db.getSongsByTag(tagType, tagValue));
ipcMain.handle('toggle-favorite', (event, id) => db.toggleFavorite(id));
ipcMain.handle('get-favorites', () => db.getFavorites());
ipcMain.handle('save-version', (event, songId, lyrics) => db.saveVersion(songId, lyrics));
ipcMain.handle('get-versions', (event, songId) => db.getVersions(songId));
ipcMain.handle('restore-version', (event, versionId) => db.restoreVersion(versionId));
ipcMain.handle('get-ideas', () => db.getIdeas());
ipcMain.handle('create-idea', (event, idea) => db.createIdea(idea));
ipcMain.handle('update-idea', (event, id, idea) => db.updateIdea(id, idea));
ipcMain.handle('delete-idea', (event, id) => db.deleteIdea(id));
ipcMain.handle('get-statistics', () => db.getStatistics());
ipcMain.handle('export-backup', () => db.exportBackup());
ipcMain.handle('import-backup', (event, data) => db.importBackup(data));
ipcMain.handle('add-highlight', (event, songId, lineText) => db.addHighlight(songId, lineText));
ipcMain.handle('get-highlights', (event, songId) => db.getHighlights(songId));
ipcMain.handle('remove-highlight', (event, highlightId) => db.removeHighlight(highlightId));
ipcMain.handle('add-best-line', (event, songId, lineText) => db.addBestLine(songId, lineText));
ipcMain.handle('get-best-lines', () => db.getBestLines());
ipcMain.handle('delete-best-line', (event, id) => db.deleteBestLine(id));
ipcMain.handle('record-writing-session', (event, words) => db.recordWritingSession(words));
ipcMain.handle('get-writing-streak', () => db.getWritingStreak());
