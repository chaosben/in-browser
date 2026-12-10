import type en from './en.js';
import help from './help.de.js';

// Deutsche Texte (Struktur aus `en.ts`).

const de: typeof en = {
	common: {
		cancel: 'Abbrechen',
		undo: 'Rückgängig',
		close: 'Schließen'
	},

	brand: {
		description: 'Bilder, Videos und Musik deiner Ordner und Playlists im Browser – als Diashow im Vollbild, gesteuert vom Handy. Hochgeladen wird nichts.'
	},

	home: {
		tagline: 'Spiele die Bilder, Videos und Musik eines Ordners oder einer Playlist ab.',
		openFolder: 'Ordner öffnen …',
		openFile: 'Datei öffnen …',
		newPlaylist: 'Neue Playlist …',
		openFolderTitle: 'Welcher Ordner soll abgespielt werden?',
		openFileTitle: 'Bild, Video, Musik oder Playlist öffnen',
		newPlaylistTitle: 'Neue Playlist',
		newPlaylistName: 'Playlist',
		empty: 'Noch nichts abgespielt. Öffne einen Ordner mit Bildern, Videos oder Musik oder eine Playlist.',
		remove: 'Aus der Liste entfernen',
		folder: 'Ordner',
		playlist: 'Playlist',
		failed: (error) => `Das hat nicht geklappt: ${error}`,
		hint: 'Videos, Musik und Playlists öffnen sich hier aus „Dateien“ mit einem Doppelklick, Bilder mit „Mit Medienplayer öffnen“.'
	},

	ribbon: {
		tabs: { file: 'Datei', play: 'Wiedergabe', view: 'Ansicht', queue: 'Playlist' },
		groups: {
			new: 'Neu',
			file: 'Datei',
			share: 'Weitergeben',
			play: 'Wiedergabe',
			order: 'Reihenfolge',
			pictures: 'Bilder',
			show: 'Anzeigen',
			panels: 'Bereiche',
			items: 'Einträge',
			move: 'Verschieben'
		}
	},

	commands: {
		newPlaylist: 'Neue Playlist …',
		openFolder: 'Ordner öffnen …',
		openFile: 'Datei öffnen …',
		saveAs: 'Als Playlist speichern …',
		saveAsTip: 'Behält die Einträge in der gezeigten Reihenfolge als Playlist-Datei (.m3u8) – auch andere Player lesen sie',
		showInFiles: 'In Dateien zeigen',
		playPause: 'Abspielen oder Pause',
		previous: 'Zurück',
		next: 'Weiter',
		shuffle: 'Zufällige Reihenfolge',
		repeat: 'Wiederholen',
		repeatModes: { off: 'Aus', all: 'Alle', one: 'Dieses' },
		seconds: 'Bilddauer',
		secondsTip: 'Wie lange jedes Bild gezeigt wird (eine Playlist kann für ein Bild eine eigene festlegen)',
		secondsValue: (s) => `${s} Sekunden`,
		fullscreen: 'Vollbild',
		counter: 'Position im Vollbild',
		counterTip: 'Zeigt „3 / 12“ in einer Ecke des Vollbilds',
		queue: 'Playlist',
		addFiles: 'Dateien hinzufügen …',
		addFilesTitle: 'Zur Playlist hinzufügen',
		remove: 'Aus der Playlist entfernen',
		moveUp: 'Nach oben',
		moveDown: 'Nach unten',
		undo: 'Rückgängig',
		redo: 'Wiederholen',
		selectAll: 'Alles auswählen',
		clearSelection: 'Auswahl aufheben'
	},

	player: {
		back: 'Zurück zur Übersicht',
		loading: 'Wird geöffnet …',
		missing: 'Dieser Ordner oder diese Datei ist nicht mehr da, oder es gibt darin nichts abzuspielen.',
		openElsewhere: 'Diese Playlist ist in einem anderen Tab dieses Browsers geöffnet. Schließe sie dort, um sie hier zu ändern.',
		readOnly: 'Diese Playlist kann hier nur abgespielt werden – ändern lässt sie sich nicht.',
		changed: (name) => `„${name}“ wurde woanders geändert, während du sie hier geändert hast.`,
		reload: 'Neu laden',
		keepMine: 'Meine Fassung behalten',
		reloaded: (name) => `„${name}“ wurde neu gelesen.`,
		saved: (name) => `Als „${name}“ behalten.`,
		open: 'Öffnen',
		removed: (count) => (count === 1 ? 'Aus der Playlist entfernt.' : `${count} Einträge aus der Playlist entfernt.`),
		added: (count) => (count === 1 ? 'Zur Playlist hinzugefügt.' : `${count} Einträge zur Playlist hinzugefügt.`),
		steered: 'Ferngesteuert',
		selected: (count) => `${count} ausgewählt`,
		search: 'Playlist durchsuchen',
		noMatch: 'Nichts gefunden.',
		queueEmpty: 'Hier gibt es nichts abzuspielen.',
		notInList: 'Keine Datei deiner Ordner – bleibt in der Playlist, wird aber nicht abgespielt.'
	},

	remote: {
		connecting: 'Verbinde mit dem Player …',
		unreachable: 'Der Player antwortet nicht. Beide Geräte brauchen eine direkte Verbindung: In einem strengen Netz (Arbeit, Hotel) hilft der Hotspot eines Handys oder dasselbe WLAN.',
		gone: 'Der Player wurde geschlossen.',
		failed: 'Die Fernsteuerung konnte nicht starten.',
		leave: 'Fernsteuerung beenden',
		notHere: 'Noch nicht auf diesem Gerät',
		notHereHint: 'Dieses Gerät zeigt seine eigene Kopie: Synchronisiere den Ordner mit deinen Geräten oder gib ihn frei, dann kommt das Bild.',
		onlyThere: 'Dieser Eintrag liegt außerhalb des Ordners des Players – hier steht nur sein Name.',
		list: 'Einträge',
		showList: 'Einträge zeigen',
		hideList: 'Einträge ausblenden'
	},

	help
};

export default de;
