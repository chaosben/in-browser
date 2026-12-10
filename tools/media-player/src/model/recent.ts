// Folders, playlists and files played here, newest first, and the folder dialogs start in – the suite's list
// (`media-player:recent`, `media-player:folder`)

import { recentDocuments } from '@in-browser/files/sources/recent.js';

export const recent = recentDocuments('media-player');
