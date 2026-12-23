import type { Messages } from './index.js';
import help from './help.de.js';

const compass = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];

const de: Messages = {
	common: {
		cancel: 'Abbrechen',
		done: 'Fertig',
		add: 'Hinzufügen',
		remove: 'Entfernen',
		undo: 'Rückgängig'
	},

	brand: {
		description: 'Deine Startseite: Links, deine Tools, Suchen, Nachrichten-Feeds, das Wetter, zuletzt geöffnete Dokumente, ein Ordner, eine Notiz und der Zustand deiner Geräte – auf jedem Gerät, bei deinen Dateien.'
	},

	ribbon: {
		tabs: { start: 'Start', widget: 'Widget' },
		groups: { widgets: 'Widgets', page: 'Seite', layout: 'Anordnung', feeds: 'Feeds', widget: 'Widget', size: 'Größe', order: 'Platz' }
	},

	commands: {
		add: 'Widget hinzufügen',
		addTip: 'Links, deine Tools, eine Suche, Feeds, das Wetter, zuletzt geöffnet, ein Ordner, eine Notiz oder der Zustand deiner Geräte',
		density: 'Dichte',
		densityTip: 'Wie dicht diese Seite ihre Widgets zeigt: Abstände, Kopfzeilen und Zeilen',
		refresh: 'Aktualisieren',
		refreshTip: 'Die Feeds und das Wetter jetzt abholen, nicht erst zu ihrer nächsten Zeit',
		settings: 'Einstellungen …',
		view: 'Ansicht',
		width: 'Breite',
		widths: { quarter: 'Ein Viertel', third: 'Ein Drittel', half: 'Die Hälfte', twoThirds: 'Zwei Drittel', threeQuarters: 'Drei Viertel', full: 'Ganze Breite' },
		height: 'Höhe',
		fit: 'An Inhalt anpassen',
		heights: { s: 'Klein', m: 'Mittel', l: 'Groß', xl: 'Sehr groß' },
		up: 'Nach oben',
		down: 'Nach unten',
		left: 'Nach links',
		right: 'Nach rechts',
		toPage: 'Auf Seite verschieben',
		remove: 'Entfernen',
		markRead: 'Alle als gelesen markieren',
		pages: 'Seiten',
		newPage: 'Neue Seite',
		renamePage: 'Seite umbenennen …',
		removePage: 'Seite entfernen',
		makeDefault: 'Standard auf diesem Gerät',
		deselect: 'Auswahl aufheben',
		previousPage: 'Vorige Seite',
		nextPage: 'Nächste Seite'
	},

	pages: {
		untitled: (n: number) => `Seite ${n}`,
		name: 'Name der Seite',
		rename: 'Seite umbenennen',
		removed: (name: string, widgets: number) => `„${name}“ entfernt${widgets ? ` mit ${widgets === 1 ? '1 Widget' : `${widgets} Widgets`}` : ''}`,
		empty: 'Diese Seite hat noch keine Widgets. Füge mit „Widget hinzufügen“ eins hinzu.',
		current: (name: string) => `Seite: ${name}`,
		locked: 'Die Anordnung wurde von einer neueren Version von in-browser geändert. Lade die Seite neu, um sie hier zu ändern.'
	},

	density: {
		label: 'Dichte',
		compact: 'Kompakt',
		normal: 'Normal (Standard)',
		roomy: 'Großzügig'
	},

	views: {
		label: 'Ansicht',
		wrap: 'Text umbrechen',
		links: { rows: 'Zeilen (Standard)', columns: 'Spalten', tiles: 'Kacheln' },
		feed: { titles: 'Nur Titel', text: 'Mit Text (Standard)', images: 'Mit Bildern', tiles: 'Kacheln' },
		recent: { list: 'Liste (Standard)', tiles: 'Kacheln' },
		folder: { list: 'Liste (Standard)', tiles: 'Kacheln' },
		media: { picture: 'Bild (Standard)', compact: 'Kompakt' },
		status: { detailed: 'Ausführlich (Standard)', compact: 'Kompakt' },
		search: { one: 'Ein Feld (Standard)', each: 'Ein Feld je Suche', side: 'Felder nebeneinander' },
		tools: { tiles: 'Kacheln (Standard)', rows: 'Zeilen' },
		weather: { detailed: 'Ausführlich (Standard)', compact: 'Kompakt' }
	},

	types: {
		links: 'Links',
		tools: 'Tools',
		search: 'Suche',
		weather: 'Wetter',
		feed: 'Feeds',
		recent: 'Zuletzt geöffnet',
		folder: 'Ordner',
		media: 'Medien',
		note: 'Notiz',
		status: 'Zustand der Suite'
	},

	home: {
		empty: 'Deine Startseite hat noch keine Widgets. Füge mit „Widget hinzufügen“ eins hinzu.',
		count: (n: number) => (n === 1 ? '1 Widget' : `${n} Widgets`),
		waiting: (n: number) => (n === 1 ? '1 Feed wartet' : `${n} Feeds warten`),
		removed: (title: string) => `„${title}“ entfernt`,
		newer: 'Dieses Widget stammt aus einer neueren Version von in-browser. Lade die Seite neu, um es zu sehen.',
		unknown: 'Dieses Widget kann diese Version nicht zeigen.',
		loadFailed: (error: string) => `Die Startseite konnte nicht geladen werden: ${error}`,
		saveFailed: (error: string) => `Nicht gespeichert: ${error}`,
		drag: 'Zum Verschieben ziehen',
		resize: 'Ziehen, um Breite und Höhe zu ändern',
		homeHint: 'Tipp: Mach diese Seite zur Startseite deines Browsers – die Hilfe sagt, wie.'
	},

	settings: {
		title: (type: string) => `${type}: Einstellungen`,
		name: 'Titel'
	},

	tools: {
		empty: 'Noch keine Tools. Wähle sie in den Einstellungen.',
		chosen: 'Deine Tools',
		add: 'Tool hinzufügen',
		up: 'Nach oben',
		remove: 'Tool entfernen'
	},

	search: {
		empty: 'Noch keine Suchen. Füge sie in den Einstellungen hinzu.',
		placeholder: (name: string) => (name ? `Mit ${name} suchen` : 'Suchen'),
		choose: 'Suchen mit',
		searches: 'Suchen',
		add: 'Suche hinzufügen',
		own: 'Eigene Suche …',
		name: 'Name',
		url: 'Adresse mit %s für den Begriff',
		urlHint: 'Suche auf der Seite nach „test“, kopiere die Adresse der Ergebnisse und setze %s an die Stelle von „test“.',
		noPlaceholder: 'Die Adresse braucht %s an der Stelle des Begriffs.',
		badAddress: 'Nur Adressen mit https:// oder http:// am Anfang gehen.',
		up: 'Nach oben',
		removeSearch: 'Suche entfernen'
	},

	weather: {
		place: 'Ort',
		noPlace: 'Noch kein Ort gewählt.',
		findPlace: 'Ort oder Postleitzahl',
		search: 'Suchen',
		searchHint: 'Die Suche fragt Open-Meteo; die Vorhersage wird für den Ort auf etwa 1 km gerundet abgeholt.',
		searching: 'Suche läuft …',
		noPlaces: 'Kein Ort dieses Namens gefunden.',
		searchFailed: 'Die Suche hat nicht geantwortet. Versuch es später noch einmal.',
		empty: 'Wähle in den Einstellungen einen Ort.',
		waiting: 'Die Vorhersage ist unterwegs …',
		failed: 'Die Vorhersage ließ sich nicht abholen.',
		show: 'In der ausführlichen Ansicht anzeigen',
		parts: { hours: 'Nächste Stunden', days: 'Nächste Tage', wind: 'Wind', rain: 'Regenwahrscheinlichkeit' },
		compass,
		wind: (force: number, speed: string, from: number | null) =>
			`Windstärke ${force}${from === null ? '' : ` aus ${compass[from]}`} (${speed} km/h)`,
		temps: (now: string, low: string | null, high: string | null) => `Jetzt ${now}${low === null ? '' : `, heute ${low} bis ${high}`}`,
		rain: (percent: number) => `Regen ${percent} %`,
		source: 'Wetterdaten: Open-Meteo',
		codes: {
			clear: 'Klar',
			partly: 'Teils bewölkt',
			overcast: 'Bedeckt',
			fog: 'Nebel',
			drizzle: 'Nieselregen',
			rain: 'Regen',
			heavyRain: 'Starker Regen',
			freezing: 'Gefrierender Regen',
			snow: 'Schnee',
			showers: 'Schauer',
			thunder: 'Gewitter',
			hail: 'Gewitter mit Hagel'
		}
	},

	links: {
		empty: 'Noch keine Links. Füge sie in den Einstellungen hinzu.',
		label: 'Name',
		url: 'Adresse',
		color: 'Farbe',
		icon: 'Symbol',
		chooseIcon: 'Symbol wählen …',
		noIcon: 'Kein Symbol',
		addLink: 'Link hinzufügen',
		removeLink: 'Link entfernen',
		up: 'Nach oben',
		invalid: 'Nur Webadressen (https:// oder http://) können Links sein.'
	},

	feed: {
		feeds: 'Feeds',
		url: 'Adresse eines Feeds',
		urlHint: 'Die Adresse eines RSS- oder Atom-Feeds (https://…).',
		checking: 'Wird geprüft …',
		found: (title: string, n: number) => `„${title}“, ${n === 1 ? '1 Eintrag' : `${n} Einträge`}`,
		count: 'Angezeigte Einträge',
		every: 'Aktualisieren',
		everyOption: (minutes: number) =>
			minutes === 30 ? 'alle 30 Minuten (Standard)' : minutes < 60 ? `alle ${minutes} Minuten` : minutes === 60 ? 'stündlich' : minutes === 1440 ? 'täglich' : `alle ${minutes / 60} Stunden`,
		empty: 'Noch keine Feeds. Füge in den Einstellungen einen hinzu.',
		noEntries: 'Der Feed hat keine Einträge.',
		loading: 'Warte auf die ersten Einträge …',
		stand: (date: string) => `Stand: ${date}`,
		notFeed: 'Diese Adresse ist kein Feed (RSS oder Atom).',
		refused: 'Abgeholt werden können nur https-Adressen im Internet.',
		unreachable: 'Der Feed war nicht erreichbar.',
		hubOnly: 'Diesen Feed kann nur ein Hub abholen: Sein Server lässt Webseiten ihn nicht lesen.',
		viaHub: 'Dein Hub holt ihn ab – die Einträge kommen mit dem nächsten Sync.',
		silent: (date: string) => `Dein Hub war zuletzt aktiv am ${date}.`,
		update: 'Dein Hub braucht ein Update, um Feeds abzuholen.',
		learnMore: 'Was ist ein Hub?',
		read: 'Gelesen',
		markedRead: (n: number) => (n === 1 ? '1 Eintrag als gelesen markiert' : `${n} Einträge als gelesen markiert`)
	},

	recent: {
		empty: 'Dokumente, die du in den Tools öffnest, erscheinen hier (auf diesem Gerät).',
		count: 'Angezeigte Einträge'
	},

	folder: {
		path: 'Ordner',
		choose: 'Wählen …',
		empty: 'Dieser Ordner ist leer.',
		missing: 'Diesen Ordner gibt es nicht (mehr).',
		showInFiles: 'In Dateien zeigen',
		more: (n: number) => `${n} weitere`
	},

	media: {
		source: 'Ordner, Playlist oder Datei',
		chooseFolder: 'Ordner wählen …',
		chooseFile: 'Datei wählen …',
		chooseFileTitle: 'Ein Bild, Video, Musik oder eine Playlist',
		seconds: 'Bilddauer',
		secondsOption: (s: number) => `${s} Sekunden`,
		notSet: 'Wähle in den Einstellungen einen Ordner, eine Playlist oder eine Datei.',
		missing: 'Dieser Ordner oder diese Datei ist nicht (mehr) da.',
		empty: 'Hier gibt es keine Bilder, Videos oder Musik.',
		openIn: (tool: string) => `Im ${tool} öffnen`,
		showInFiles: 'In Dateien zeigen'
	},

	note: {
		placeholder: 'Schreib etwas …',
		file: 'Datei',
		choose: 'Datei wählen …',
		newFile: 'Neue Datei',
		folder: 'Notizen',
		name: 'Notiz',
		edit: 'Bearbeiten',
		empty: 'Leer – klicke zum Schreiben.',
		missing: (path: string) => `Die Datei „${path}“ gibt es nicht mehr.`,
		locked: 'Diese Datei ist in einem anderen Tab geöffnet – sie wird hier gezeigt, aber nicht geändert.',
		openIn: (tool: string) => `Mit ${tool} öffnen`,
		showInFiles: 'In Dateien zeigen',
		failed: (error: string) => `Die Notiz konnte nicht gespeichert werden: ${error}`
	},

	status: {
		devices: 'Geräte',
		devicesOnline: (online: number, all: number) => `${online} von ${all} verbunden`,
		devicesNone: 'Keine anderen Geräte',
		folderSync: 'Synchronisierter Ordner',
		folderNone: 'Keiner',
		folderStates: { off: 'Aus', paused: 'Braucht Zugriff', setup: 'Wartet auf deine Wahl', idle: 'Aktuell', syncing: 'Synchronisiert …' },
		storage: 'Speicher',
		storageUsed: (used: string, quota: string) => `${used} von ${quota}`,
		trash: 'Papierkorb',
		trashCount: (n: number) => (n === 1 ? '1 Eintrag' : `${n} Einträge`),
		shares: 'Freigaben',
		sharesCount: (n: number) => (n === 0 ? 'Keine' : n === 1 ? '1 aktiv' : `${n} aktiv`)
	},

	help
};

export default de;
