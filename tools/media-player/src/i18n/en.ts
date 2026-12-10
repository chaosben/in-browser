import help from './help.en.js';
// English texts. This file defines the structure; `de.ts` must have the same keys.

const en = {
	common: {
		cancel: 'Cancel',
		undo: 'Undo',
		close: 'Close'
	},

	brand: {
		description: 'Pictures, videos and music of your folders and playlists in your browser – as a slideshow in full screen, steered from your phone. Nothing is uploaded.'
	},

	home: {
		tagline: 'Play the pictures, videos and music of a folder or a playlist.',
		openFolder: 'Open folder …',
		openFile: 'Open file …',
		newPlaylist: 'New playlist …',
		openFolderTitle: 'Which folder should be played?',
		openFileTitle: 'Open a picture, video, music or playlist',
		newPlaylistTitle: 'New playlist',
		newPlaylistName: 'Playlist',
		empty: 'Nothing played yet. Open a folder with pictures, videos or music, or a playlist.',
		remove: 'Remove from the list',
		folder: 'Folder',
		playlist: 'Playlist',
		failed: (error: string) => `That didn't work: ${error}`,
		hint: 'Videos, music and playlists open here from Files with a double-click; pictures with “Open with Media Player”.'
	},

	ribbon: {
		tabs: { file: 'File', play: 'Play', view: 'View', queue: 'Playlist' },
		groups: {
			new: 'New',
			file: 'File',
			share: 'Pass on',
			play: 'Play',
			order: 'Order',
			pictures: 'Pictures',
			show: 'Show',
			panels: 'Panels',
			items: 'Entries',
			move: 'Move'
		}
	},

	commands: {
		newPlaylist: 'New playlist …',
		openFolder: 'Open folder …',
		openFile: 'Open file …',
		saveAs: 'Save as playlist …',
		saveAsTip: 'Keeps the entries in the order shown as a playlist file (.m3u8) – other players read it too',
		showInFiles: 'Show in Files',
		playPause: 'Play or pause',
		previous: 'Previous',
		next: 'Next',
		shuffle: 'Shuffle',
		repeat: 'Repeat',
		repeatModes: { off: 'Off', all: 'All', one: 'This one' },
		seconds: 'Picture duration',
		secondsTip: 'How long each picture is shown (a playlist may set its own for a picture)',
		secondsValue: (s: number) => `${s} seconds`,
		fullscreen: 'Full screen',
		counter: 'Position in full screen',
		counterTip: 'Shows “3 / 12” in a corner of the full screen',
		queue: 'Playlist',
		addFiles: 'Add files …',
		addFilesTitle: 'Add to the playlist',
		remove: 'Remove from the playlist',
		moveUp: 'Move up',
		moveDown: 'Move down',
		undo: 'Undo',
		redo: 'Redo',
		selectAll: 'Select all',
		clearSelection: 'Clear selection'
	},

	player: {
		back: 'Back to the overview',
		loading: 'Opening …',
		missing: 'This folder or file is gone, or it holds nothing to play.',
		openElsewhere: 'This playlist is open in another tab of this browser. Close it there to change it here.',
		readOnly: 'This playlist can only be played here – it can\'t be changed.',
		changed: (name: string) => `“${name}” was changed elsewhere while you changed it here.`,
		reload: 'Reload',
		keepMine: 'Keep my version',
		reloaded: (name: string) => `“${name}” was read again.`,
		saved: (name: string) => `Kept as “${name}”.`,
		open: 'Open',
		removed: (count: number) => (count === 1 ? 'Removed from the playlist.' : `${count} entries removed from the playlist.`),
		added: (count: number) => (count === 1 ? 'Added to the playlist.' : `${count} entries added to the playlist.`),
		steered: 'Steered by a remote control',
		selected: (count: number) => `${count} selected`,
		search: 'Search the playlist',
		noMatch: 'Nothing matches.',
		queueEmpty: 'Nothing to play here.',
		notInList: 'Not a file of your folders – kept in the playlist, but not played.'
	},

	remote: {
		connecting: 'Connecting to the player …',
		unreachable: 'The player doesn\'t answer. Both devices need a direct connection: in a strict network (at work, in a hotel) a phone\'s hotspot or the same Wi-Fi helps.',
		gone: 'The player was closed.',
		failed: 'The remote control could not be started.',
		leave: 'End remote control',
		notHere: 'Not on this device yet',
		notHereHint: 'This device shows its own copy: sync the folder with your devices or share it, then the picture comes.',
		onlyThere: 'This entry lies outside the folder of the player – only its name is shown here.',
		list: 'Entries',
		showList: 'Show the entries',
		hideList: 'Hide the entries'
	},

	help
};

export default en;
