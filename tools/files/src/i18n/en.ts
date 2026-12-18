import help from './help.en.js';
// English texts. This file defines the structure; `de.ts` must have the same keys.

const en = {
	common: {
		cancel: 'Cancel',
		close: 'Close',
		rename: 'Rename',
		download: 'Download'
	},

	brand: {
		description:
			'Manage the files of your in-browser tools in the browser storage and keep them in sync with a folder on your computer.'
	},

	toolbar: {
		newFolder: 'New folder',
		newTextFile: 'New text file',
		upload: 'Upload',
		uploadFiles: 'Upload files',
		uploadFolder: 'Upload folder',
		search: 'Search in this folder',
		list: 'List',
		grid: 'Tiles',
		hidden: 'Hidden items',
		refresh: 'Refresh'
	},

	/** Names and tooltips of commands that have no other text */
	commands: {
		undo: 'Undo',
		undoTip: 'Takes back the last renaming, moving, pasting or duplicating',
		openWith: 'Open with',
		downloadTip: 'The selection, else the open folder (several entries and folders as ZIP)',
		shareTip: 'Shares the selected folder, else the open one, with a guest',
		syncSettings: 'Sync settings',
		syncHere: 'Sync on this device',
		syncHereTip: 'Whether the selected folder, else the open one, is kept on this device',
		up: 'Up one folder'
	},

	ribbon: {
		tabs: {
			home: 'Home',
			share: 'Share',
			connect: 'Connect',
			sync: 'Sync',
			view: 'View',
			// Shown while entries are selected
			selection: 'Selection',
			// Shown while the trash is open
			trash: 'Trash'
		},
		groups: {
			new: 'New',
			clipboard: 'Clipboard',
			organize: 'Organize',
			select: 'Select',
			find: 'Find',
			share: 'Share',
			download: 'Download',
			sync: 'Sync',
			devices: 'Devices',
			trash: 'Trash',
			show: 'Show',
			panels: 'Panels',
			open: 'Open',
			entries: 'Entries'
		}
	},

	panels: {
		folders: 'Folders'
	},

	view: {
		sortBy: 'Sort by',
		ascending: 'Ascending',
		descending: 'Descending'
	},

	columns: {
		name: 'Name',
		kind: 'Type',
		size: 'Size',
		modified: 'Modified',
		// In the trash
		origin: 'Original location',
		deleted: 'Deleted'
	},

	menu: {
		open: 'Open',
		openWith: (tool: string) => `Open with ${tool}`,
		preview: 'Preview',
		download: 'Download',
		downloadZip: 'Download as ZIP',
		rename: 'Rename',
		duplicate: 'Duplicate',
		copy: 'Copy',
		cut: 'Cut',
		paste: 'Paste',
		delete: 'Delete',
		properties: 'Properties',
		selectAll: 'Select all',
		moveTo: 'Move to …',
		moveHere: 'Move here',
		clearSelection: 'Clear selection'
	},

	list: {
		loading: 'Loading …',
		unsupported: 'Your browser lacks the storage Files needs (Origin Private File System). Use a current browser.',
		empty: 'This folder is empty. Drop files here or use “Upload”.',
		noMatch: 'Nothing matches your search.',
		items: (n: number) => (n === 1 ? '1 item' : `${n} items`),
		selected: (n: number) => `${n} selected`,
		newFolderName: 'New folder',
		newTextFileName: 'New text file.txt',
		dropHere: (folder: string) => `Drop to upload into “${folder}”`,
		hint: 'Double-click opens, right-click shows all actions, a click on the name of the selected item renames it. Drag items onto a folder to move them, hold Ctrl to copy.'
	},


	properties: {
		title: 'Properties',
		kind: 'Type',
		location: 'Location',
		size: 'Size',
		modified: 'Modified',
		contents: 'Contains',
		counts: (files: number, folders: number) =>
			`${files === 1 ? '1 file' : `${files} files`}, ${folders === 1 ? '1 folder' : `${folders} folders`}`,
		calculating: 'Calculating …'
	},

	preview: {
		none: 'There is no preview for this file.',
		tooLarge: 'The file is too large for a text preview.'
	},

	toasts: {
		uploaded: (n: number) => (n === 1 ? '1 file uploaded' : `${n} files uploaded`),
		uploading: (name: string) => `Uploading ${name} …`,
		pasted: (n: number) => (n === 1 ? '1 item pasted' : `${n} items pasted`),
		moved: (n: number) => (n === 1 ? '1 item moved' : `${n} items moved`),
		copied: (n: number) => (n === 1 ? '1 item copied' : `${n} items copied`),
		duplicated: (n: number) => (n === 1 ? '1 item duplicated' : `${n} items duplicated`),
		renamed: (name: string) => `Renamed to “${name}”`,
		undo: 'Undo',
		zipping: 'Preparing the ZIP file …'
	},

	storage: {
		used: (used: string, quota: string) => `${used} of ${quota} used`,
		/** The browser hasn't promised to keep the storage (footer, links to the help) */
		notKept: 'The browser may clear this storage',
		notKeptHint: 'This browser hasn’t promised to keep the storage of in-browser. Keep a copy – sync with a folder or another device – or install in-browser. Opens the help.'
	},

	/** Folders on the computer opened live (sidebar section “Connected”) */
	/** Sharing a folder with a guest */
	share: {
		action: 'Share …',
		title: (folder: string) => `Share “${folder}”`,
		intro: 'A guest gets this folder in their browser with a link or QR code: it is copied onto their device and kept in sync while in-browser is open here. When the share ends, the copy there is deleted.',
		mode: 'The guest may',
		view: 'View only',
		viewHint: 'Open, preview and download files (default).',
		edit: 'Edit',
		editHint: 'Also save, upload, rename and delete – deleted items go into the trash here.',
		untilEnded: 'Until you end it',
		validity: 'The link works until you end the share. Whoever has it gets in while no one else is connected – give it only to your guest.',
		create: 'Share',
		link: 'Link for the guest',
		qr: 'QR code of the share link',
		copy: 'Copy link',
		copied: 'Link copied.',
		waiting: 'Waiting for the guest – one browser at a time can open the link.',
		connected: 'Guest connected.',
		away: 'The guest is not connected right now.',
		end: 'End share',
		endTitle: 'End the share?',
		endMessage: (folder: string) => `The guest can no longer open “${folder}”. Nothing in the folder changes.`,
		shared: 'shared',
		guestConnected: 'Guest connected',
		guestWaiting: 'No guest connected',
		menu: (folder: string) => `Actions for the share of “${folder}”`,
		ended: 'The share has ended.',
		endedHint: 'Its copy on this device was deleted. What you copied into My files stays.',
		remove: 'Remove',
		show: 'Show link',
		panelLabel: 'Folders shared with a guest',
		section: 'Shares',
		new: 'Share a folder …',
		chooseTitle: 'Choose a folder to share',
		chooseConfirm: 'Share this folder',
		notRoot: 'My files as a whole can’t be shared – choose a folder in it.',
		notShareable: 'This folder isn’t on this device (it is left out of the sync here), so it can’t be shared from here.',
		help: 'How sharing with a guest works',
		unsupported: 'This browser can’t share folders. Use a current version of Chrome, Edge, Firefox or Safari.'
	},

	/** Folders this device doesn't sync, opened live from the other devices */
	remote: {
		live: 'Live from your other devices',
		unreachable: (name: string, devices: string[]) =>
			devices.length
				? `“${name}” can’t be reached right now – it is on ${devices.join(', ')}, and none of them is connected.`
				: `“${name}” can’t be reached right now – none of your connected devices has it.`,
		help: 'How folders that aren’t synced here work'
	},

	connected: {
		title: 'Connected',
		connect: 'Connect …',
		connectHint: 'Opens a folder on your computer, a WebDAV server or S3 storage live – nothing is copied into the browser –, or unlocks an encrypted folder of My files.',
		kinds: {
			folder: 'Folder on this computer …',
			folderUnsupported: 'Folder on this computer (needs Chrome or Edge on a computer)',
			webdav: 'WebDAV server …',
			s3: 'S3 storage …',
			vault: 'Encrypted folder in My files …'
		},
		/** Picking the encrypted folder to connect */
		chooseVault: 'Choose an encrypted folder',
		chooseVaultConfirm: 'Unlock this folder',
		notVault: 'This folder isn’t an encrypted folder – or it lies in a folder this device doesn’t sync. Choose the encrypted folder itself, not a folder inside it.',
		edit: 'Edit …',
		noAccess: (name: string) => `The browser needs your permission again for “${name}”.`,
		allow: 'Allow access',
		allowHint: 'Tip: choose “Allow on every visit”, then it stays connected.',
		disconnect: 'Disconnect',
		disconnectTitle: 'Disconnect the folder?',
		disconnectMessage: (name: string) =>
			`Nothing in “${name}” is deleted. It just no longer shows up here; you can connect it again at any time.`,
		alsoSynced: (name: string) => `My files already sync with “${name}” – its content now shows up twice.`,
		live: (name: string) => `Live from “${name}” on your computer`,
		liveServer: (name: string) => `Live from “${name}”`,
		sharedCopy: (host: string) => (host ? `Shared by ${host} – a copy on this device` : 'Shared – a copy on this device'),
		help: 'How connected folders work'
	},

	/** Encrypted folders (gocryptfs) in My files */
	vault: {
		/** Ribbon group in the tab “Connect” */
		group: 'Encrypted',
		newFolder: 'New encrypted folder …',
		newTitle: 'New encrypted folder',
		newIntro: 'Everything you put into it is stored encrypted – in this browser, on your other devices and in the synced folder on your computer.',
		name: 'Name',
		defaultName: 'Private',
		format: 'Format',
		/** A format in the list; the default one is marked */
		formatOption: (name: string, isDefault: boolean) => (isDefault ? `${name} (default)` : name),
		/** What each format means, below the list */
		formats: {
			gocryptfs:
				'Opens on a computer with gocryptfs (Linux, macOS) or cppcryptfs (Windows). Names and contents are encrypted; how many files and folders there are and roughly how large they are stays visible.',
			cryptomator:
				'Opens with Cryptomator on computers and phones. Names, contents and how the folders nest are encrypted; how many files there are and roughly how large they are stays visible. There is no key to write down here: if you may forget the password, open the folder once in Cryptomator and make its recovery key there.'
		},
		password: 'Password',
		repeat: 'Repeat password',
		mismatch: 'The passwords don’t match.',
		tooShort: (n: number) => `Use at least ${n} characters.`,
		create: 'Create',
		creating: 'Creating …',
		cancel: 'Cancel',
		keyTitle: 'Write down the master key',
		keyIntro: 'If you forget the password, only this key opens the folder (with gocryptfs on a computer: “-masterkey”). Keep it somewhere safe – in-browser doesn’t keep it for you and can’t show it again.',
		copy: 'Copy',
		copied: 'The master key is on the clipboard.',
		done: 'Done',
		showEncrypted: 'Show encrypted files',
		/** Footer while the decrypted folder is open */
		status: (name: string) => `Decrypted from “${name}” in My files`,
		remembered: 'Key remembered on this device'
	},

	log: {
		title: 'Troubleshooting',
		record: 'Record a log of the sync (devices and folder)',
		hint: 'Turn it on on every device involved, reproduce the problem, then export the log on each. It stays on this device until you export it and contains file and device names – look through it before you pass it on.',
		count: (n: number) => (n === 1 ? '1 entry' : `${n} entries`),
		export: 'Export log',
		clear: 'Clear log',
		fileName: (device: string, date: string) => `in-browser-sync-log-${device}-${date}.txt`
	},

	syncHub: {
		title: 'Sync'
	},

	devices: {
		title: 'Your devices',
		intro: 'Sync these files from device to device – phone, laptop, tablet. No cloud, no account.',
		unsupported: 'This browser can’t sync with other devices. Use a current version of Chrome, Edge, Firefox or Safari.',
		connect: 'Connect devices',
		enterKey: 'Enter key',
		howItWorks: 'How it works',
		addDevice: 'Add device',
		chooseFolders: 'Choose folders',
		syncNow: 'Sync now',
		leave: 'Disconnect this device',
		removeNamed: (name: string) => `Remove “${name}”`,
		remove: 'Remove device',
		rename: 'Rename',
		thisDevice: 'this device',
		online: 'connected',
		syncing: (done: number, total: number) => `syncing … ${done}/${total}`,
		lastSeen: (ago: string) => `last seen ${ago}`,
		/** Seen by another device, not by this one */
		lastSeenVia: (ago: string, via: string) => `last seen ${ago} by ${via}`,
		never: 'not seen yet',
		unreachable: 'Online, but no connection to it came about. It is tried again by itself.',
		/** The meeting point isn't reached, or passes nothing more on today (`P2pView.meeting`) */
		meetingUnreachable: 'The meeting point of your devices can’t be reached, so nothing syncs with them. It is tried again by itself.',
		meetingPaused: (time: string) => `The meeting point passes nothing more on today: its free amount of data for a day is used up. Syncing with your devices goes on at ${time}.`,
		meetingHelp: 'More about this',
		/** The same when the devices meet at a hub (`P2pView.place`) */
		hubUnreachable: (host: string) => `The hub ${host}, where your devices meet, can’t be reached from this device, so nothing syncs with them. It is tried again by itself.`,
		hubPaused: (host: string, time: string) => `The hub ${host} passes nothing more on for you today: the amount its owner set for a day is used up. Syncing with your devices goes on at ${time}.`,
		outdated: 'Needs an update: open in-browser there and reload the page.',
		newer: 'Runs a newer version: reload this page.',
		lastSync: (ago: string) => `last synced ${ago}`,
		upToDate: 'up to date',
		probablyBehind: (changes: string, ago: string) => `Probably not up to date: ${changes} since the last sync ${ago}.`,
		changes: (n: number, more: boolean) => (more ? `more than ${n} changes` : n === 1 ? '1 change' : `${n} changes`),
		waiting: 'Waiting for your other devices. Open in-browser on one of them.',
		/** No other device connected, but all have the same state as this one (as far as known) */
		allUpToDate: 'All your devices are up to date. Changes travel as soon as in-browser is open on two of them.',
		/** Another device has changes this one doesn’t have yet */
		ahead: 'Has changes this device doesn’t have yet.',
		selfAhead:
			'Another of your devices has changes this device doesn’t have yet. Open in-browser there (or on a device that synced with it) before you continue here – otherwise conflict copies may appear.',
		excludedCount: (n: number) => (n === 1 ? '1 folder not synced on this device' : `${n} folders not synced on this device`),
		pendingDeletes: (n: number) => `${n} files were deleted on another device. Delete them here as well?`,
		applyDeletes: 'Delete here too',
		runsWhileOpen: 'Syncing runs while in-browser is open on at least two devices – or all the time with a hub on a computer or home server.',
		hub: 'Set up a hub',
		removeTitle: (name: string) => `Remove “${name}”?`,
		removeMessage:
			'It can no longer connect to your devices and gets nothing new. What it already has stays there – remote deleting isn’t possible.',
		leaveTitle: 'Disconnect this device?',
		leaveMessage: 'Your files stay here and on the other devices. This device just stops syncing; you can connect it again later.',
		removedTitle: 'This device was removed from your devices.',
		removedMessage: 'It no longer syncs. The files that were synced stay here until you delete them.',
		resetKeep: 'Reset, keep files',
		resetDelete: 'Delete files and reset',
		resetDeleteTitle: 'Delete all files on this device and reset?',
		resetDeleteMessage:
			'This deletes every file in Files on this device and resets syncing to the start. The other devices are not affected.',
		resetHint: 'Resetting brings this device back to the start: you can connect it again with a new key.',
		nameLabel: 'Name of this device',
		nameHint: 'So you can tell your devices apart, e.g. “Laptop office”.',
		suggestion: (browser: string, system: string) => (browser && system ? `${browser} on ${system}` : browser || system || 'My device'),
		phone: 'Android phone',
		tablet: 'Android tablet',
		next: 'Next',
		back: 'Back',
		close: 'Close',
		cancel: 'Cancel',
		start: 'Connect',
		failed: (message: string) => `That didn’t work: ${message}`
	},

	pair: {
		title: 'Add device',
		yourKey: 'Your key',
		atHub: (host: string) => `Your devices meet at ${host}: the new device needs the link or the QR code – the key alone doesn’t say where.`,
		scan: 'Scan the code with the camera of your phone, or enter the key in in-browser on the other device (Files → Your devices → Enter key).',
		copyLink: 'Copy link',
		copied: 'Link copied.',
		validity: 'Valid once, for 24 hours, while this device is online.',
		warning: 'Whoever has this key can connect a device and read and change all your synced files.',
		waiting: 'Waiting for the other device …',
		added: (name: string) => `${name} was added.`,
		addAnother: 'Add another device'
	},

	/** Asked before a share link (`/files#share=…`) connects */
	shareLink: {
		title: 'Open this share?',
		message: 'This link opens a folder or file that somebody shares with you. Your browser connects to their device and copies what is shared onto this device. Open it only if you know who the link is from.',
		replaces: 'The share that is open in this browser now is closed, and its copy here is deleted.',
		at: (host: string) => `The connection runs through ${host}.`,
		open: 'Open share'
	},

	/** Where the devices meet (`MeetingPlace`, `PlaceDialog`) */
	place: {
		title: 'Meeting point',
		standard: 'Your devices meet at in-browser’s meeting point (default).',
		atHub: (host: string) => `Your devices meet at your hub ${host}.`,
		atFriend: (host: string) => `Your devices meet at the hub ${host}, with an access key from its owner.`,
		change: 'Own hub …',
		back: 'Use the default',
		backTitle: 'Meet at in-browser’s meeting point again?',
		backMessage: 'Your devices then meet through the website again, within its amount of data for a day. Devices that are off right now learn it at the hub – keep it running until all of them were on once (they look there for 30 days).',
		help: 'A hub as meeting point',
		dialogTitle: 'Meet at a hub',
		dialogIntro: 'In place of in-browser’s meeting point your devices can meet at a hub – your own, or one whose owner lets you. Nothing between your devices passes the website then. Every device must reach the hub’s address.',
		address: 'Address of the hub',
		addressPlaceholder: 'e.g. hub.example.org or hub.example.org:8443',
		invalidAddress: 'That is no host name.',
		key: 'Setup key or access key',
		keyHint: 'Leave empty for a hub that is one of your devices already. A new hub shows a setup key (“in-browser-hub setup”); the owner of another hub gives you an access key.',
		check: 'Check',
		checking: 'Asking the hub …',
		none: 'No hub answers at this address. Check name and port; the hub must run with its web server, with a certificate this browser accepts. For a hub in your home network, allow the browser to reach devices in the local network when it asks.',
		own: (name: string) => `This is your hub “${name}”.`,
		setup: 'A new hub waits here for this setup key. It becomes one of your devices and their meeting point.',
		taken: 'This hub belongs to other devices already. Its owner can give you an access key.',
		needKey: 'This hub is not one of your devices. Enter its setup key, or an access key from its owner.',
		friend: 'The hub takes this access key.',
		wrongKey: 'The hub doesn’t know this key. A setup key has 20 characters, an access key 26.',
		use: 'Meet here',
		using: 'Moving …',
		moved: (host: string) => `Your devices meet at ${host} now.`,
		timeout: 'The hub didn’t join in time. Is “in-browser-hub setup” still running, and is this the key it shows?',
		cancel: 'Cancel'
	},

	join: {
		title: 'Connect this device',
		keyLabel: 'Key',
		keyPlaceholder: 'XXXX-XXXX-XXXX-XXXX-XXXX',
		invalidKey: 'That is not a valid key (20 characters).',
		atHub: (host: string) => `The devices meet at ${host}.`,
		confirm: 'Connect this device with your devices? All files will be synced with the other devices.',
		connecting: 'Connecting … keep in-browser open on the device that shows the key.',
		timeout: 'No answer. Is in-browser open on the other device, and is the key still valid?',
	},

	explain: {
		title: 'How it works',
		simple: 'Simple',
		expert: 'For experts',
		points: [
			'Your devices exchange files **encrypted from device to device** – they meet at a meeting point that passes the encrypted data on and stores nothing.',
			'Syncing happens **while at least two devices have in-browser open**. One tab with any tool is enough, even in the background. On a phone only while the page is in front. What was missed is caught up. A **hub** on a computer or home server keeps syncing even when no browser is open.',
			'**Every device has its own key.** A new device only joins with a one-time key one of your devices issues. You can remove a lost device at any time.',
			'For each device you can leave out folders. They then stay only where they are.'
		],
		diagram: 'Three devices, each connected to the meeting point between them',
		expertSections: [
			['Transport', 'Every device keeps a WebSocket (TLS) to the meeting point, wss://…/meet/<room> – the site’s Worker, one room object per room. The room says who is there and passes packets on to the device they name; it stores nothing. On top of it every two devices have a connection encrypted end to end: one-time X25519 keys, every frame AES-GCM encrypted with a key per direction and the frame’s number as nonce (a changed, reordered or repeated frame ends it), a window of 2 MiB with receipts. No WebRTC, no STUN, no port to open.'],
			['Meeting point', 'A room is entered with a token derived from the room secret; the room’s name is the hash of that token, so only who knows the secret gets in and the meeting point never learns it. It sees IP addresses, timing, the amount of data and the room’s name – never contents, file names or keys. It counts packets and bytes per room and per internet address and passes nothing more on for the rest of the day (UTC) once a limit is reached, so it stays within a free allowance. Every removal brings a new room secret. In place of the site’s, a hub can be the meeting point (a signed entry of the member log names its host): the same rooms at wss://<host>/meet/<room>, without a daily limit, open only for rooms a signed-in device of the hub asked for or with an access key.'],
			['Identity', 'Ed25519 key pair per device (WebCrypto, not extractable, IndexedDB). The device ID is the fingerprint of the public key. Signing in signs a nonce together with the hash of the connection’s key exchange, so the meeting point can’t sit in between.'],
			['Members', 'Hash-chained log of signed entries (create, add, remove, rename), merged on every contact. A removal beats concurrent entries of the removed device; mutual concurrent removals remove both. A device that was offline learns about a removal from any member – if it meets the removed device first, that one can still sync with it until then.'],
			['One-time key', '100 bits, valid once and for 24 hours, only while the issuing device is online. Proven by HMAC over the hash of the connection’s key exchange in both directions.'],
			['Sync', 'Every device keeps a ledger: per path the state of the file here and a version vector (device → number of its last change in it), for a deleted path too (180 days). Two devices compare their ledgers; the one with the smaller ID drives. A version that holds the other is taken over without a copy, whatever the clocks say; of two versions made apart the one changed later holds (the clock of the device that changed it) and the other becomes a conflict copy – none for hidden tool data. Files from before the ledger have no version and are compared against the stored state of the last sync of the two devices. SHA-256 avoids needless transfers; many deletions at once wait for confirmation (on either device). Right before overwriting or deleting, the state is compared with the one planned on – what changed meanwhile is left alone. Deletions and replacements from other devices are applied; what you delete goes into the trash folder, which syncs like any other. Renames in upper/lower case only stay renames. Folder choice = intersection of both devices, never causes deletions.'],
			['Knowledge', 'Change log with running numbers per device and version vectors: the basis of the hints on devices that are probably not up to date, also when they got changes indirectly.'],
			['Storage', 'Files in the OPFS (persistence requested); keys, member log, ledger, sync state and vectors in IndexedDB.'],
			['Limits', 'Runs only in an open tab, on phones only in the foreground. What a removed device already has, it keeps. A hub lifts the first limit: a Node process that joins as a device and keeps the files in a folder on disk. All users share the meeting point’s allowance for a day.']
		] as [string, string][],
		more: 'More about syncing in the help',
		hub: 'Hub: an always-on device for your computer or home server',
		source: 'Source code of the P2P module',
		diagnostics: 'Diagnostics',
		ownFingerprint: 'This device',
		connection: { meet: 'through the meeting point', unknown: 'unknown' } as Record<string, string>,
		rtt: (ms: number) => `${ms} ms`,
		meeting: 'Meeting point',
		meetingState: { connected: 'reached', unreachable: 'not reached', paused: 'paused for today' },
		noPeers: 'No device connected right now.',
		copyDiagnostics: 'Copy diagnostics',
		copied: 'Diagnostics copied.'
	},

	/** Connecting a server (`ConnectDialog`) */
	connect: {
		webdav: 'Connect a WebDAV server',
		editWebdav: 'Edit WebDAV server',
		s3: 'Connect S3 storage',
		editS3: 'Edit S3 storage',
		webdavIntro: 'A folder on Nextcloud, ownCloud, a NAS or any WebDAV server opens live here – nothing is copied into the browser.',
		s3Intro: 'A bucket of AWS S3, Cloudflare R2, Backblaze B2, Wasabi, MinIO or other S3-compatible storage opens live here.',
		url: 'Address of the folder',
		username: 'User name',
		password: 'Password or app password',
		provider: 'Provider',
		providers: { aws: 'Amazon S3', r2: 'Cloudflare R2', b2: 'Backblaze B2', wasabi: 'Wasabi', other: 'Other (MinIO …)' },
		region: 'Region',
		bucket: 'Bucket',
		endpoint: 'Endpoint',
		prefix: 'Folder in the bucket',
		prefixPlaceholder: 'empty: the whole bucket',
		pathStyle: 'Bucket in the path (path-style addresses)',
		accessKeyId: 'Access key ID',
		secretKey: 'Secret access key',
		keepSecret: 'unchanged',
		name: 'Name',
		namePlaceholder: 'optional',
		httpsOnly: 'Only HTTPS addresses work (or a server on this computer).',
		secretStays: 'The password stays on this device, encrypted. It is never synced.',
		unreachable: 'The server can’t be reached, or it doesn’t allow access from the browser (CORS).',
		wrongCredentials: 'The server didn’t accept the user name or password.',
		corsHelp: 'How to set it up',
		notFound: 'The server answered, but this folder or bucket doesn’t exist.',
		cancel: 'Cancel',
		connect: 'Connect',
		save: 'Save'
	},

	/** Choosing folders before a sync target starts (`ScopeSetupDialog`) */
	scopeSetup: {
		titleFolder: (folder: string) => `Choose folders for “${folder}”`,
		titleDevice: 'Choose what this device syncs',
		hintSetup: 'Nothing is transferred until you start. Large folders and those that don’t fit are deselected – you can change that.',
		hintFolder: 'Deselected folders stay where they are – in My files and in the folder on your computer. They just aren’t synced.',
		hintDevice: 'Deselected folders stay on your other devices; here you open them live from there.',
		comesHere: (size: string) => `Comes here: ${size}`,
		goesThere: (size: string) => `Goes there: ${size}`,
		free: (size: string) => `Free in the browser: ${size}`,
		incoming: (size: string) => `${size} comes here`,
		outgoing: (size: string) => `${size} goes there`,
		toDevices: (size: string) => `${size} goes to your devices`,
		both: (size: string) => `${size} on both sides`,
		large: 'large',
		full: 'doesn’t fit',
		start: 'Start syncing',
		apply: 'Apply',
		later: 'Later',
		cancel: 'Cancel',
		waitingForDevices: 'Waiting for your other devices – keep in-browser open on one of them …',
		unreadable: 'The folder on your computer can’t be read right now. Allow access again first.'
	},

	/** New folders held back before they arrive (large or not fitting) */
	held: {
		waiting: (name: string, size: string) => `New folder “${name}” (${size}) waits for your confirmation.`,
		why: (limit: string) => `It is larger than ${limit}.`,
		full: 'It doesn’t fit into the browser’s free storage.',
		sync: 'Sync',
		exclude: 'Exclude',
		limit: 'Change the limit'
	},

	scope: {
		empty: 'No folders yet.',
		asking: 'Asking your other devices …',
		failed: (error: string) => `The folders could not be read: ${error}`,
		title: 'Choose folders',
		hint: 'Folders you deselect stay on the other devices and keep syncing there – only this device doesn’t get them.',
		always: 'Always synced (tool data)',
		onlyOn: (devices: string) => `only on ${devices}`,
		excludeTitle: (name: string) => `Stop syncing “${name}” on this device?`,
		excludeMessage: 'The copy on this device is deleted – the folder stays on your other devices, and here you open it live from one of them (it needs to be connected).',
		exclude: 'Don’t sync on this device',
		include: 'Sync again on this device',
	},

	sync: {
		title: 'Folder on your computer',
		intro:
			'Keep these files in sync with a real folder, e.g. one your sync tool (Syncthing, Nextcloud, Dropbox …) carries to your other computers. The newer version wins.',
		unsupported: 'Your browser cannot access folders on your computer. Use Chrome or Edge for this.',
		connect: 'Choose folder',
		connected: (folder: string) => `Synced with “${folder}”`,
		paused: (folder: string) => `Paused: the browser needs your permission again for “${folder}”.`,
		renew: 'Allow access',
		renewHint: 'Tip: choose “Allow on every visit” so syncing continues by itself.',
		syncing: 'Syncing …',
		syncNow: 'Sync now',
		disconnect: 'Disconnect',
		disconnectTitle: 'Disconnect the folder?',
		disconnectMessage: (folder: string) =>
			`Nothing is deleted – neither here nor in “${folder}”. Syncing just stops; you can choose a folder again at any time.`,
		lastSync: (time: string) => `Last synced ${time}`,
		failed: (n: number) => (n === 1 ? '1 file could not be synced.' : `${n} files could not be synced.`),
		confirmDeletes: (n: number) => `${n} files were deleted in the folder on your computer. Delete them here as well?`,
		applyDeletes: 'Delete here too',
		restoreInstead: 'Restore them instead',
		chooseFolders: 'Choose folders …',
		setup: 'Waiting for your choice: nothing is synced until you have chosen the folders.',
		runsWhileOpen: 'Syncing runs while any in-browser tool is open in this browser.'
	},

	/** The trash: what the user deleted, on every device (a special folder at the end of the panel “Folders”) */
	trash: {
		title: 'Trash',
		intro: 'What you delete lands here first – on all your devices, so you can get it back on any of them.',
		elsewhere: 'In the synced folder on your computer and with a hub it is the hidden folder “.in-browser-trash”.',
		/** Deleted here by a sync because it was deleted elsewhere past the trash (an earlier version of this device) */
		localOnly: 'only on this device',
		summary: (n: number, size: string) => (n === 1 ? `1 item, ${size}` : `${n} items, ${size}`),
		nothing: 'The trash is empty.',
		kept: (days: number | null) => (days === null ? 'Items stay until you empty the trash.' : `Items stay ${days} days, then they are removed for good.`),
		changeKept: 'Change in the settings',
		from: (folder: string) => `from ${folder}`,
		when: (time: string, size: string) => `deleted ${time} · ${size}`,
		restore: 'Restore',
		restored: (path: string) => `Restored as “${path}”.`,
		restoredMany: (n: number) => `${n} items restored.`,
		picked: (n: number) => (n === 0 ? 'Select items to restore or delete them' : n === 1 ? '1 selected' : `${n} selected`),
		remove: 'Delete for good',
		removeTitle: 'Delete for good?',
		removeMessage: (name: string) => `“${name}” cannot be restored afterwards – on none of your devices.`,
		removeMessageMany: (n: number) => `${n} items cannot be restored afterwards – on none of your devices.`,
		empty: 'Empty trash',
		emptyTitle: 'Empty the trash?',
		emptyMessage: (n: number) => (n === 1 ? '1 item is deleted for good, on all your devices.' : `${n} items are deleted for good, on all your devices.`),
		/** Added to the question when earlier versions of replaced files go with it */
		emptyVersions: (size: string) => `The earlier versions on this device (${size}) are removed too.`,
		/** Above the entries: what the earlier versions of files a sync replaced take here */
		versions: (size: string) => `Earlier versions of files a sync replaced: ${size}, only on this device. “Empty trash” removes them too.`,
		more: (n: number) => `${n} more – restore or delete some first.`,
		close: 'Close'
	},

	/** “Earlier version …” of a file: what a sync replaced or deleted on this device last */
	versions: {
		action: 'Earlier version …',
		tip: 'What a sync replaced on this device last – restore it as a copy',
		title: (name: string) => `Earlier version of “${name}”`,
		intro: 'When a sync replaces or deletes this file because it changed on another device or in the synced folder, the version that was here is kept – on this device only, and only the one from the last time.',
		none: 'No earlier version on this device.',
		/** Date of the version itself is shown above; this is when the sync took it away */
		replaced: (time: string) => `replaced ${time}`,
		deleted: (time: string) => `deleted ${time}`,
		restore: 'Restore',
		restored: (path: string) => `Restored as “${path}”.`,
		open: 'Open'
	},

	/** Help window and the page `/help/files` (topics in help.en.ts) */
	help
};

export default en;
