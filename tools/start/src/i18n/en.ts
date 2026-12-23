import help from './help.en.js';
// English texts. This file defines the structure; `de.ts` must have the same keys.

const compass = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

const en = {
	common: {
		cancel: 'Cancel',
		done: 'Done',
		add: 'Add',
		remove: 'Remove',
		undo: 'Undo'
	},

	brand: {
		description: 'Your start page: links, your tools, searches, news feeds, the weather, recently opened documents, a folder, a note and the state of your devices – on every device, kept with your files.'
	},

	ribbon: {
		tabs: { start: 'Start', widget: 'Widget' },
		groups: { widgets: 'Widgets', page: 'Page', layout: 'Layout', feeds: 'Feeds', widget: 'Widget', size: 'Size', order: 'Place' }
	},

	commands: {
		add: 'Add widget',
		addTip: 'Links, your tools, a search, feeds, the weather, recently opened, a folder, a note or the state of your devices',
		density: 'Density',
		densityTip: 'How dense this page shows its widgets: padding, heads and rows',
		refresh: 'Refresh',
		refreshTip: 'Fetch the feeds and the weather now, not only at their next time',
		settings: 'Settings …',
		view: 'View',
		width: 'Width',
		widths: { quarter: 'A quarter', third: 'A third', half: 'Half', twoThirds: 'Two thirds', threeQuarters: 'Three quarters', full: 'Full width' },
		height: 'Height',
		fit: 'Fit to content',
		heights: { s: 'Small', m: 'Medium', l: 'Large', xl: 'Extra large' },
		up: 'Move up',
		down: 'Move down',
		left: 'Move left',
		right: 'Move right',
		toPage: 'Move to page',
		remove: 'Remove',
		markRead: 'Mark all as read',
		pages: 'Pages',
		newPage: 'New page',
		renamePage: 'Rename page …',
		removePage: 'Remove page',
		makeDefault: 'Default on this device',
		deselect: 'Clear selection',
		previousPage: 'Previous page',
		nextPage: 'Next page'
	},

	pages: {
		untitled: (n: number) => `Page ${n}`,
		name: 'Name of the page',
		rename: 'Rename page',
		removed: (name: string, widgets: number) => `“${name}” removed${widgets ? ` with ${widgets === 1 ? '1 widget' : `${widgets} widgets`}` : ''}`,
		empty: 'This page has no widgets yet. Add one with “Add widget”.',
		current: (name: string) => `Page: ${name}`,
		locked: 'The arrangement was changed by a newer version of in-browser. Reload the page to change it here.'
	},

	density: {
		label: 'Density',
		compact: 'Compact',
		normal: 'Normal (default)',
		roomy: 'Roomy'
	} as Record<string, string>,

	views: {
		label: 'View',
		wrap: 'Wrap text',
		links: { rows: 'Rows (default)', columns: 'Columns', tiles: 'Tiles' },
		feed: { titles: 'Titles only', text: 'With text (default)', images: 'With pictures', tiles: 'Tiles' },
		recent: { list: 'List (default)', tiles: 'Tiles' },
		folder: { list: 'List (default)', tiles: 'Tiles' },
		media: { picture: 'Picture (default)', compact: 'Compact' },
		status: { detailed: 'Detailed (default)', compact: 'Compact' },
		search: { one: 'One field (default)', each: 'One field per search', side: 'Fields side by side' },
		tools: { tiles: 'Tiles (default)', rows: 'Rows' },
		weather: { detailed: 'Detailed (default)', compact: 'Compact' }
	} as { label: string; wrap: string } & Record<string, Record<string, string> | string>,

	types: {
		links: 'Links',
		tools: 'Tools',
		search: 'Search',
		weather: 'Weather',
		feed: 'Feeds',
		recent: 'Recently opened',
		folder: 'Folder',
		media: 'Media',
		note: 'Note',
		status: 'State of the suite'
	} as Record<string, string>,

	home: {
		empty: 'Your start page has no widgets yet. Add one with “Add widget”.',
		count: (n: number) => (n === 1 ? '1 widget' : `${n} widgets`),
		waiting: (n: number) => (n === 1 ? '1 feed waiting' : `${n} feeds waiting`),
		removed: (title: string) => `“${title}” removed`,
		newer: 'This widget was made by a newer version of in-browser. Reload the page to show it.',
		unknown: 'This widget can’t be shown by this version.',
		loadFailed: (error: string) => `The start page could not be loaded: ${error}`,
		saveFailed: (error: string) => `Not saved: ${error}`,
		drag: 'Drag to move',
		resize: 'Drag to change width and height',
		homeHint: 'Tip: make this page your browser’s start page – the help says how.'
	},

	settings: {
		title: (type: string) => `${type}: settings`,
		name: 'Title'
	},

	tools: {
		empty: 'No tools yet. Choose them in the settings.',
		chosen: 'Your tools',
		add: 'Add tool',
		up: 'Move up',
		remove: 'Remove tool'
	},

	search: {
		empty: 'No searches yet. Add them in the settings.',
		placeholder: (name: string) => (name ? `Search with ${name}` : 'Search'),
		choose: 'Search with',
		searches: 'Searches',
		add: 'Add search',
		own: 'Own search …',
		name: 'Name',
		url: 'Address with %s for the term',
		urlHint: 'Search for “test” on the site, copy the address of the results and put %s where “test” stands.',
		noPlaceholder: 'The address needs %s where the term goes.',
		badAddress: 'Only addresses starting with https:// or http:// work.',
		up: 'Move up',
		removeSearch: 'Remove search'
	},

	weather: {
		place: 'Place',
		noPlace: 'No place chosen yet.',
		findPlace: 'Town or postcode',
		search: 'Search',
		searchHint: 'The search asks Open-Meteo; the forecast is fetched for the place rounded to about 1 km.',
		searching: 'Searching …',
		noPlaces: 'No place of that name found.',
		searchFailed: 'The search didn’t answer. Try again later.',
		empty: 'Choose a place in the settings.',
		waiting: 'The forecast is on its way …',
		failed: 'The forecast couldn’t be fetched.',
		show: 'Show in the detailed view',
		parts: { hours: 'Next hours', days: 'Next days', wind: 'Wind', rain: 'Chance of rain' },
		/** The eighths of the compass from north, clockwise */
		compass,
		/** `from`: the compass point, null when it is calm or not known */
		wind: (force: number, speed: string, from: number | null) =>
			`Wind force ${force}${from === null ? '' : ` from ${compass[from]}`} (${speed} km/h)`,
		/** `low`/`high`: null without a forecast of the day */
		temps: (now: string, low: string | null, high: string | null) => `Now ${now}${low === null ? '' : `, today ${low} to ${high}`}`,
		rain: (percent: number) => `Rain ${percent} %`,
		source: 'Weather data: Open-Meteo',
		codes: {
			clear: 'Clear',
			partly: 'Partly cloudy',
			overcast: 'Overcast',
			fog: 'Fog',
			drizzle: 'Drizzle',
			rain: 'Rain',
			heavyRain: 'Heavy rain',
			freezing: 'Freezing rain',
			snow: 'Snow',
			showers: 'Showers',
			thunder: 'Thunderstorm',
			hail: 'Thunderstorm with hail'
		}
	},

	links: {
		empty: 'No links yet. Add them in the settings.',
		label: 'Name',
		url: 'Address',
		color: 'Color',
		icon: 'Symbol',
		chooseIcon: 'Choose symbol …',
		noIcon: 'No symbol',
		addLink: 'Add link',
		removeLink: 'Remove link',
		up: 'Move up',
		invalid: 'Only web addresses (https:// or http://) can be links.'
	},

	feed: {
		feeds: 'Feeds',
		url: 'Address of a feed',
		urlHint: 'The address of an RSS or Atom feed (https://…).',
		checking: 'Checking …',
		found: (title: string, n: number) => `“${title}”, ${n === 1 ? '1 entry' : `${n} entries`}`,
		count: 'Entries shown',
		every: 'Refresh',
		everyOption: (minutes: number) =>
			minutes === 30 ? 'every 30 minutes (default)' : minutes < 60 ? `every ${minutes} minutes` : minutes === 60 ? 'every hour' : minutes === 1440 ? 'daily' : `every ${minutes / 60} hours`,
		empty: 'No feeds yet. Add one in the settings.',
		noEntries: 'The feed has no entries.',
		loading: 'Waiting for the first entries …',
		stand: (date: string) => `As of ${date}`,
		notFeed: 'This address is no feed (RSS or Atom).',
		refused: 'Only https addresses on the internet can be fetched.',
		unreachable: 'The feed could not be reached.',
		hubOnly: 'Only a hub can fetch this feed: its server keeps web pages from reading it.',
		viaHub: 'Your hub fetches it – the entries come with the next sync.',
		silent: (date: string) => `Your hub was last active ${date}.`,
		update: 'Your hub needs an update to fetch feeds.',
		learnMore: 'What is a hub?',
		read: 'Read',
		markedRead: (n: number) => (n === 1 ? '1 entry marked as read' : `${n} entries marked as read`)
	},

	recent: {
		empty: 'Documents you open in the tools appear here (on this device).',
		count: 'Entries shown'
	},

	folder: {
		path: 'Folder',
		choose: 'Choose …',
		empty: 'This folder is empty.',
		missing: 'This folder doesn’t exist (any more).',
		showInFiles: 'Show in Files',
		more: (n: number) => `${n} more`
	},

	media: {
		source: 'Folder, playlist or file',
		chooseFolder: 'Choose folder …',
		chooseFile: 'Choose file …',
		chooseFileTitle: 'A picture, video, music or playlist',
		seconds: 'Picture duration',
		secondsOption: (s: number) => `${s} seconds`,
		notSet: 'Choose a folder, a playlist or a file in the settings.',
		missing: 'This folder or file isn’t there (any more).',
		empty: 'There are no pictures, videos or music here.',
		openIn: (tool: string) => `Open in ${tool}`,
		showInFiles: 'Show in Files'
	},

	note: {
		placeholder: 'Write something …',
		file: 'File',
		choose: 'Choose file …',
		newFile: 'New file',
		/** Folder and name of a new note's file (a number is added when taken) */
		folder: 'Notes',
		name: 'Note',
		edit: 'Edit',
		empty: 'Empty – click to write.',
		missing: (path: string) => `The file “${path}” isn’t there any more.`,
		locked: 'This file is open in another tab – it is shown here but not changed.',
		openIn: (tool: string) => `Open with ${tool}`,
		showInFiles: 'Show in Files',
		failed: (error: string) => `The note could not be saved: ${error}`
	},

	status: {
		devices: 'Devices',
		devicesOnline: (online: number, all: number) => `${online} of ${all} connected`,
		devicesNone: 'No other devices',
		folderSync: 'Synced folder',
		folderNone: 'None',
		folderStates: { off: 'Off', paused: 'Needs access', setup: 'Waits for your choice', idle: 'Up to date', syncing: 'Syncing …' } as Record<string, string>,
		storage: 'Storage',
		storageUsed: (used: string, quota: string) => `${used} of ${quota}`,
		trash: 'Trash',
		trashCount: (n: number) => (n === 1 ? '1 item' : `${n} items`),
		shares: 'Shares',
		sharesCount: (n: number) => (n === 0 ? 'None' : n === 1 ? '1 active' : `${n} active`)
	},

	help
};

export default en;
