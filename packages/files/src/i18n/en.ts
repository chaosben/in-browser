// Texts of the file system components (file dialog, error messages). Defines the structure; de.ts must have the
// same keys.
const en = {
	root: 'My files',
	kinds: {
		folder: 'Folder',
		file: 'File',
		fileType: (ext: string) => `${ext} file`,
		package: (tool: string) => `${tool} project`
	},

	dialog: {
		titleOpen: 'Open',
		titleSave: 'Save as',
		titleFolder: 'Choose folder',
		chooseFolder: 'Choose this folder',
		open: 'Open',
		openCount: (n: number) => `Open (${n})`,
		save: 'Save',
		cancel: 'Cancel',
		up: 'Up one folder',
		newFolder: 'New folder',
		folderName: 'Name of the new folder',
		create: 'Create',
		name: 'Name',
		empty: 'Nothing here yet.',
		exists: (name: string) => `“${name}” already exists here. Choose another name.`,
		replace: 'Replace',
		replaces: (name: string) => `“${name}” already exists here and will be replaced.`,
		/** Choice between My files and the connected folders */
		place: 'Place'
	},

	errors: {
		notFound: (name: string) => `“${name}” no longer exists.`,
		exists: (name: string) => `“${name}” already exists.`,
		collision: (name: string) => `There is already an entry that only differs in upper/lower case from “${name}”.`,
		invalidName: (name: string) => `“${name}” is not a valid name.`,
		intoItself: (name: string) => `“${name}” cannot be moved or copied into itself.`,
		root: (_name: string) => 'This is not possible with the top folder.',
		offline: (name: string) => `“${name}” can’t be reached right now.`,
		denied: (name: string) => `The browser doesn’t allow access to “${name}” right now. Allow it in Files under “Connected”.`,
		readOnly: (name: string) => `“${name}” can only be read.`,
		ended: (_name: string) => 'The share has ended.',
		taken: (_name: string) => 'This share is open in another browser right now. Try again later.',
		credentials: (name: string) => `The server of “${name}” didn’t accept the sign-in data. Change them in Files under “Connected”.`,
		full: (name: string) => `“${name}” doesn’t fit: the storage of this browser is full. Free space in Files, e.g. with “Empty trash”.`,
		locked: (name: string) => `“${name}” is encrypted and locked. Unlock it with its password.`,
		damaged: (name: string) => `“${name}” can’t be decrypted: it is damaged or was changed without the key.`
	},

	/** Sync status in the footer of every tool (`SyncIndicator`) */
	indicator: {
		label: 'Sync status',
		folder: (folder: string) => `Folder “${folder}”`,
		synced: 'Up to date',
		syncing: 'Syncing …',
		paused: 'Paused',
		pausedHint: 'Allow access again in Files.',
		failed: (n: number) => (n === 1 ? '1 file not synced' : `${n} files not synced`),
		pendingDeletes: (n: number) => `${n} deletions wait for your confirmation`,
		setup: 'Waiting for your choice',
		heldFolders: (n: number, name: string) => (n === 1 ? `New folder “${name}” waits` : `${n} new folders wait`),
		lastSync: (ago: string) => `Last synced ${ago}`,
		syncNow: 'Sync now',
		manage: 'Manage in Files',
		help: 'How syncing works'
	},

	/** Moving what the user deletes into the trash (every tool) */
	trash: {
		moved: (name: string) => `“${name}” is in the trash.`,
		movedMany: (n: number) => `${n} items are in the trash.`,
		undo: 'Undo',
		/** Deleting in a connected folder, which has no trash */
		forGoodTitle: 'Delete for good?',
		forGood: (name: string) => `“${name}” is in a connected folder, which has no trash. It will be deleted for good.`,
		forGoodMany: (n: number) => `${n} items are in a connected folder, which has no trash. They will be deleted for good.`,
		forGoodConfirm: 'Delete'
	},

	/** Earlier versions: what a sync replaced or deleted on this device */
	versions: {
		/** Part of the name of a restored version next to the current file: `Plan (earlier version).md` */
		restoredLabel: 'earlier version'
	},

	/** Connected folders (access, index pages of the tools) */
	document: {
		saveFailed: (error: string) => `Saving failed: ${error}`,
		changedTitle: (name: string) => `“${name}” was changed elsewhere`,
		changedMessage: 'Another version was saved – on another device, in another tab or by another program. Reload to see it here; you have no unsaved changes.',
		reload: 'Reload',
		keep: 'Don’t reload',
		dontAsk: 'Don’t ask again while it is open'
	},

	connected: {
		allow: 'Allow access',
		noAccess: (name: string) => `The browser needs your permission again for “${name}”.`,
		notAllowed: (name: string) => `The browser didn’t allow access to “${name}”. If it didn’t ask you, the folder may be gone or the browser blocks the question – choose the folder again.`,
		notAnswering: (name: string) => `The browser hasn’t answered the question for “${name}” yet. If you see no question, reload the page and choose “Allow access” again – you then pick the folder anew.`,
		reload: 'Reload page',
		chooseAgain: 'Choose folder again',
		editCredentials: 'Change sign-in data'
	},

	/** Index pages of the tools (`IndexPage`) */
	start: {
		recent: 'Recently opened',
		unsupported: 'This browser has no file system for websites (OPFS). Please use a current browser.',
		open: 'Open'
	},

	/** Guest shares: one folder for a browser outside your devices */
	share: {
		/** A share opened as a guest, under “Connected” */
		connection: (folder: string, host: string) => (host ? `${folder} from ${host}` : folder),
		pending: 'Shared folder',
		viewOnly: 'View only',
		/** Whose version a conflict copy holds when a guest and the sharing device both changed a file */
		guest: 'guest',
		host: 'sharing device',
		/** The state of a share opened as a guest: its copy here */
		syncing: (done: number, total: number) => (total ? `Fetching the share … ${done}/${total}` : 'Fetching the share …'),
		connecting: 'Looking for the sharing device …',
		offline: 'The sharing device can’t be reached right now – you see the share as it last was.',
		taken: 'The share is open in another browser right now – this one tries again by itself.',
		ask: (size: string) => `The share is ${size} large. Fetch it onto this device?`,
		askFull: (size: string) => `The share is ${size} large and doesn’t fit this browser’s free storage.`,
		fetch: 'Fetch',
		failed: (n: number) => (n === 1 ? '1 file could not be synced.' : `${n} files could not be synced.`)
	},

	/** Sharing with a guest (dialog of every tool) */
	shareDialog: {
		action: 'Share …',
		tip: 'A guest opens this file in their browser – with a link, a QR code or four words',
		title: (name: string) => `Share “${name}”`,
		introFolder: 'A guest gets this folder in their browser: it is copied onto their device and kept in sync while in-browser is open here. When the share ends, the copy there is deleted.',
		introFile: 'A guest gets this file in their browser: it is copied onto their device and kept in sync while in-browser is open here. When the share ends, the copy there is deleted.',
		mode: 'The guest may',
		view: 'View only',
		viewHint: 'Open, preview and download (default).',
		edit: 'Edit',
		editHint: 'Also save, upload, rename and delete – deleted items go into the trash here.',
		duration: 'The share ends',
		durations: ['After an hour', 'After a day (default)', 'After a week', 'When you end it'],
		create: 'Share',
		link: 'Link for the guest',
		qr: 'QR code of the share link',
		copy: 'Copy link',
		copied: 'Link copied.',
		showWords: 'Show four words',
		wordsHint: 'Easier on another computer: open in-browser there, choose “Open a share” and type these words.',
		wordsLabel: 'Words for the guest',
		/** With a hub as meeting point the words are an address */
		wordsHintHub: 'Easier on another computer: type this address into the browser there – it works once.',
		hubHint: (host: string) => `Your guest reaches you through your hub ${host}: that works only if its certificate is one every browser accepts.`,
		wordsLeft: (minutes: number) => (minutes <= 1 ? 'They work for less than a minute more, once.' : `They work for ${minutes} more minutes, once.`),
		wordsUsed: 'The words were used or ran out.',
		newWords: 'New words',
		waiting: 'Waiting for the guest – one browser at a time can open it.',
		connected: 'Guest connected.',
		away: 'The guest is not connected right now.',
		untilEnded: 'Until you end it',
		endsAt: (at: Date) => `Ends ${at.toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })}`,
		end: 'End share',
		endTitle: 'End the share?',
		endMessage: (name: string) => `The guest can no longer open “${name}”. Nothing of it changes here.`,
		help: 'How sharing with a guest works',
		cancel: 'Cancel',
		close: 'Close',
		unavailable: 'Only files of My files on this device can be shared from here.'
	},

	/** What other browsers offer live (`live-sessions.ts`) */
	live: {
		present: (title: string, peer: string) => (peer ? `${peer} presents “${title}”` : `Your guest presents “${title}”`),
		play: (title: string, peer: string) => (peer ? `${peer} plays “${title}”` : `Your guest plays “${title}”`),
		control: 'Remote control',
		join: 'Join'
	},

	/** Opening a share with its four words */
	openShare: {
		title: 'Open a share',
		/** In the menu “Connect …” */
		menu: 'A share by four words …',
		intro: 'Type the four words the sharing device shows – upper or lower case doesn’t matter.',
		label: 'Four words',
		placeholder: 'e.g. apple river cloud stone',
		hostLabel: 'Hub of whoever shares (only if they named one)',
		hostPlaceholder: 'e.g. hub.example.org',
		notHost: 'That is no host name of a hub.',
		open: 'Open',
		opening: 'Asking the sharing device …',
		notWords: 'These aren’t four known words. Check each one.',
		ended: 'These words don’t open a share (any more): they work once and for 10 minutes. Ask for new ones.',
		offline: 'The sharing device didn’t answer. Check the words; in-browser has to be open there, and both devices need the internet to find each other.',
		cancel: 'Cancel'
	},

	/** Encrypted folders in My files (`sources/vault/`), shown decrypted under “Connected” while unlocked */
	vault: {
		/** Its name under “Connected” */
		connection: (name: string) => `${name} (encrypted)`,
		unlockTitle: 'Unlock encrypted folder',
		unlockIntro: (name: string, format: string) => `“${name}” is encrypted (${format}). Its contents show only after you unlock it with its password.`,
		password: 'Password',
		remember: 'Remember on this device',
		rememberHint: 'Then it unlocks by itself in this browser – whoever uses it can open the folder.',
		unlock: 'Unlock',
		/** Menus and buttons that open the dialog */
		unlockMenu: 'Unlock …',
		unlocking: 'Unlocking …',
		cancel: 'Cancel',
		lock: 'Lock',
		wrongPassword: 'The password is wrong.',
		unsupported: 'This encrypted folder uses settings in-browser can’t open (gocryptfs: e.g. XChaCha20, AES-SIV or a security key; Cryptomator: a vault of Cryptomator Hub or one older than format 8).',
		invalid: 'This folder has the files of an encrypted folder, but they are damaged.',
		notLocal: 'An encrypted folder opens only when it lies on this device. Include it in the folders this device syncs first.',
		/** Shown in a locked folder's place and above the encrypted folder in My files */
		locked: (name: string) => `“${name}” is encrypted and locked.`,
		encryptedHere: (format: string) => `This is an encrypted folder (${format}): what you see are its encrypted files. Unlock it to see and change its contents.`,
		remembered: 'Its key is remembered on this device'
	},

	/** Sync with a folder on disk */
	folderSync: {
		/** Whose version a conflict copy holds: `Notes (conflict browser).md` */
		browser: 'browser',
		folder: 'folder'
	},

	/** Sync with your other devices (footer of every tool, toasts) */
	p2p: {
		/** Part of the name of a conflict copy: `Notes (conflict Laptop).md` */
		conflictLabel: (device: string) => `conflict ${device}`,
		connected: (online: number, total: number) => `${online} of ${total} devices connected`,
		waiting: 'Waiting for your devices',
		syncingWith: (name: string, done: number, total: number) => `Syncing with ${name} … ${done}/${total}`,
		/** No other device connected, and all of them have the same state as this one (as far as known) */
		allUpToDate: 'All devices up to date',
		upToDate: 'up to date',
		ahead: 'has changes this device is missing',
		probablyBehind: (name: string) => `${name} probably not up to date`,
		selfBehind: 'This device is not up to date',
		removed: 'This device was removed from your devices',
		online: 'connected',
		lastSeen: (ago: string) => `last seen ${ago}`,
		/** Seen by another device, not by this one */
		lastSeenVia: (ago: string, via: string) => `last seen ${ago} by ${via}`,
		never: 'not seen yet',
		unreachable: 'online, but not reachable',
		/** The meeting point isn't reached: no device can be met (`P2pView.meeting`) */
		meetingUnreachable: 'The meeting point of your devices can’t be reached',
		meetingPaused: (time: string) => `Syncing with your devices is paused until ${time}`,
		hubUnreachable: (host: string) => `The hub ${host}, where your devices meet, can’t be reached`,
		outdated: 'needs an update of in-browser',
		newer: 'has a newer version – reload this page',
		missing: (n: number, more: boolean) =>
			more ? `more than ${n} changes missing` : n === 1 ? '1 change missing' : `${n} changes missing`,
		pendingDeletes: (n: number) => `${n} deletions wait for your confirmation`,
		manage: 'Manage devices',
		conflicts: (names: string[]) =>
			names.length === 1
				? `“${names[0]}” was changed on two devices – both versions are kept.`
				: `${names.length} files were changed on two devices – both versions are kept.`,
		added: (name: string) => `${name} was added to your devices.`,
		removedDevice: (name: string) => `${name} was removed from your devices.`,
		paired: 'This device is now connected with your devices.',
		oldCopy: (name: string) =>
			`“${name}” isn’t synced on this device and now opens live from your other devices – the old copy that was still here is in the trash.`
	},

	/** The suite settings (`settings.ts`): one entry per category and setting, named so it explains itself */
	settings: {
		title: 'Settings',
		open: 'Settings',
		close: 'Close',
		back: 'All settings',
		categoriesLabel: 'Categories',
		synced: 'Applies on all your devices.',
		chooseFolder: 'Choose …',
		chooseFolderTitle: 'Choose a folder',
		saveFailed: (error: string) => `The setting couldn’t be saved: ${error}`,
		categories: { profile: 'Profile', trash: 'Trash', folders: 'Folders', sync: 'Sync' },
		profile: {
			name: { label: 'Your name' }
		},
		trash: {
			days: {
				label: 'Remove deleted items for good after',
				option: (days: number | null) => (days === null ? 'Never' : `${days} days`)
			}
		},
		folders: {
			screenshots: { label: 'Folder for screenshots' }
		},
		sync: {
			askAbove: {
				label: 'Ask before syncing new folders larger than',
				option: (bytes: number | null) => (bytes === null ? 'Never ask' : bytes >= 1e9 ? `${bytes / 1e9} GB` : `${bytes / 1e6} MB`)
			}
		}
	},

	/** “Send …”: a file to another app of the device (not a guest share) */
	send: {
		action: 'Send …',
		tip: 'Gives the file to another app on this device – mail, a messenger …',
		failed: 'The file could not be sent.',
		ready: (n: number) => (n === 1 ? 'The file is ready to send.' : `The ${n} files are ready to send.`),
		now: 'Send'
	},

	/** Files another app shared with in-browser or opened with it */
	receive: {
		saveTitle: 'Where should the file be kept?',
		folderTitle: (n: number) => `Where should the ${n} files be kept?`,
		notSaved: 'Not kept – nothing was saved.'
	},

	/** Why a name is not allowed (shown while typing) */
	names: {
		empty: 'Enter a name.',
		dots: '“.” and “..” are not allowed.',
		chars: 'These characters are not allowed: \\ / : * ? " < > |',
		reserved: 'This name is reserved on Windows.',
		trailing: 'The name must not start with a space or end with a space or dot.',
		long: 'The name is too long.'
	}
};

export default en;
