// Help pages of the whole suite (`/help/…`), English leads; `help.de.ts` must have the same keys. The help of each
// tool comes from the tool (`@in-browser/<tool>/i18n/help.en.js`). Describe what users see and do, with the labels
// of the UI in quotes; no internals.

import { BRAND } from '@in-browser/brand/brand.js';
import type { HelpContent } from '@in-browser/brand/help.js';

/** CORS rule a bucket needs for the site (help page “Connected folders”) */
const s3Cors = JSON.stringify([{ AllowedOrigins: [BRAND.suiteUrl], AllowedMethods: ['GET', 'HEAD', 'PUT', 'POST', 'DELETE'], AllowedHeaders: ['*'], ExposeHeaders: ['ETag'], MaxAgeSeconds: 3600 }]);

const install = {
	unix: `curl -fsSL ${BRAND.suiteUrl}/hub/install.sh | sh`,
	windows: `irm ${BRAND.suiteUrl}/hub/install.ps1 | iex`
};

const help = {
	title: 'Help',
	intro: 'How the in-browser tools work, where your files are kept and how your devices sync.',
	searchLabel: 'Search help',
	searchPlaceholder: 'Search all help …',
	noMatch: (query: string) => `Nothing in the help matches “${query}”.`,
	suite: 'Everything in-browser',
	tools: 'Tools',
	toolTitle: (tool: string) => `${tool} help`,
	toolSummary: (tool: string) => `Everything about ${tool}, step by step`,
	openTool: (tool: string) => `Open ${tool}`,
	contents: 'Contents',
	allHelp: 'All help',

	pages: {
		storage: {
			title: 'Your files and storage',
			summary: 'Where your files are kept, how much space they take and how to keep a copy',
			topics: {
				where: {
					title: 'Where your files are',
					items: {
						browser: {
							title: 'In your browser, not on a server',
							text: 'Every in-browser tool saves into one storage of your browser on this device. Nothing is uploaded – there is no server that could store your files. All tools share this storage: a PDF from the PDF Editor, a project from Screen Capture and a text from the Text Editor are all files there. Files shows and manages them, like the file manager of your computer.'
						},
						perBrowser: {
							title: 'One storage per browser',
							text: 'The storage belongs to this browser on this device. Another browser, another browser profile or a private window has its own, empty storage. Clearing the site data of this site, resetting or uninstalling the browser deletes it.',
							tip: 'Keep a copy elsewhere – in a folder on your computer or on your other devices – if your files matter to you.'
						},
						kept: {
							title: 'Kept permanently',
							text: 'When you first save something, in-browser asks the browser to keep its storage even when space runs low. Chrome and Edge decide by themselves (sooner for a site you use often or have installed), Firefox asks you. Safari deletes the data of sites you haven’t opened for seven days; added to the home screen (iPhone, iPad) or the Dock (Mac), a site keeps its data. As long as the browser hasn’t agreed and nothing syncs, the footer of Files says “The browser may clear this storage”.',
							tip: 'Don’t rely on the browser alone: sync with a folder on your computer or with another device. Then a cleared storage costs you nothing.'
						},
						tabs: {
							title: 'Several tabs',
							text: 'All tabs of this browser see the same files. Changes from another tab appear by themselves. A document that is open for editing in one tab may be locked in a second one – the tool then says so.'
						},
						connected: {
							title: 'Folders that stay on your computer',
							text: 'Besides My files, Files can open folders on your computer live (“Connected”). They take no space in the browser storage.',
							link: { href: '/help/connected', label: 'Connected folders' }
						}
					}
				},
				copy: {
					title: 'Keeping a copy',
					items: {
						folder: {
							title: 'Folder on your computer',
							text: 'In Files, choose “Folder on your computer” → “Choose folder”. Before anything is copied, “Choose folders” shows what would come here and what would go there; “Start syncing” begins. From then on the files are kept in sync with this real folder in both directions: the newer version wins, deletions in the folder are confirmed before they apply here. The sync runs while in-browser is open in this browser – the overview or any tool. After a restart the browser may ask again for access: the sync settings then say “Paused”, and “Allow access” continues. If the browser says no, a message offers “Choose folder again”: pick the same folder, and the sync goes on where it was – nothing is set up or compared anew. If it doesn’t answer at all, the message offers “Reload page”; after that “Allow access” lets you pick the folder anew. Don’t use “Disconnect” for this: choosing the folder after it starts the setup from the beginning. A project of Screen Capture lies there as a folder, e.g. “Trip.screencapture”, with its recordings inside – leave what is in it as it is. Only Chrome and Edge on a computer can access folders.',
							tip: 'Choose a folder your sync program (Syncthing, Nextcloud, Dropbox …) or your backup already covers – then your files reach your other computers and your backup by themselves. When the browser asks again for access, choose “Allow on every visit”, so the sync continues without asking.'
						},
						devices: {
							title: 'On your other devices',
							text: 'Connect your phone, laptop or tablet in Files under “Your devices”: the files then sync between them, encrypted from device to device. Each device keeps a full copy.',
							link: { href: '/help/sync', label: 'Sync between your devices' }
						},
						download: {
							title: 'Download',
							text: 'In Files, select files and choose “Download”, or “Download as ZIP” for a folder or several files. Most tools also export their documents in common formats, e.g. Screen Capture as MP4.'
						}
					}
				},
				space: {
					title: 'Storage space',
					items: {
						quota: {
							title: 'How much fits',
							text: 'Browsers give a site a share of the free space on the device – usually a large part of it. The footer of Files shows how much in-browser uses and how much the browser allows. Recordings and imported videos take the most space, texts very little. When the storage is full, saving says so (“… doesn’t fit: the storage of this browser is full”), and the sync leaves out files that don’t fit until there is room.'
						},
						free: {
							title: 'Freeing space',
							text: 'What you delete goes into the trash first and still takes space there. It is freed when the trash is emptied – by hand in Files (“Trash” → “Empty trash”) or by itself after the time chosen in the settings (“Trash”).',
							link: { href: '/help/sync#trash', label: 'How the trash works' }
						}
					}
				}
			} satisfies HelpContent
		},

		sync: {
			title: 'Sync between your devices',
			summary: 'Connect your phone, laptop and tablet – encrypted from device to device, without an account',
			topics: {
				basics: {
					title: 'How it works',
					items: {
						meeting: {
							title: 'Encrypted from device to device',
							text: 'Your devices exchange their files encrypted, without an account. They meet at a meeting point that is part of the in-browser website: it passes the data on, can’t read it and stores nothing. So it works from any network that reaches the website – at home, on mobile data, in a company network – with nothing to set up. Each device keeps a full copy of the synced files and works without the others.'
						},
						connected: {
							title: 'Only My files',
							text: 'What syncs is My files. Folders under “Connected” stay where they are and don’t travel to your other devices.',
							link: { href: '/help/connected', label: 'Connected folders' }
						},
						when: {
							title: 'When devices sync',
							text: 'Two devices sync while both have in-browser open – one tab is enough, the page with all tools or any tool, also in the background. On a phone the page has to be in front. Going from one tool to another, to the overview or to another document keeps the connections of that tab; only loading the page anew (or closing the tab) makes it find your devices again, which takes a few seconds. What a device missed is caught up the next time it meets one of the others – also through a third one: what your laptop got from the hub, your phone gets from the laptop. Each device knows what the others have, also when it learned that through another device: a device that isn’t open shows “up to date” with when and by whom it was last seen (“last seen 2 hours ago by Laptop”), and the footer says “All devices up to date”. A device that may still lack changes shows as the warning symbol alone in the footer – its tooltip and its menu name the device (“Laptop probably not up to date”); “This device is not up to date” says that another one has changes this device doesn’t have yet.',
							tip: 'If your devices are rarely open at the same time, set up a hub on a computer or home server that is always on: it syncs with each device whenever that one is open.'
						},
						hub: {
							title: 'Always on: the hub',
							text: 'A small program for a computer or home server that joins your devices like a browser and keeps the files in an ordinary folder. Changes then travel even when your other devices are never online at the same time.',
							link: { href: '/help/hub', label: 'Set up a hub' }
						},
						browsers: {
							title: 'Browsers',
							text: 'Syncing devices works in current versions of Chrome, Edge, Firefox and Safari, on computers and phones.'
						}
					}
				},
				connect: {
					title: 'Connecting a device',
					items: {
						first: {
							title: 'On a device you already use',
							text: 'Open Files, then “Your devices” → “Connect devices”. Give this device a name you recognize, e.g. “Laptop office”, and choose “Connect”. A QR code and a key appear. For further devices later: “Your devices” → “Add device”.'
						},
						second: {
							title: 'On the new device',
							text: 'Scan the QR code with the camera of your phone – the link opens in-browser there. Or open Files on the new device, choose “Your devices” → “Enter key” and type the key. Keep in-browser open on the first device until the new one is connected.'
						},
						key: {
							title: 'The key',
							text: 'A key works once, for 24 hours, and only while the device that shows it is online.',
							tip: 'Whoever has the key can connect a device and read and change all your synced files. Only enter it on your own devices and never send it to anyone.'
						},
						setup: {
							title: 'Look first, then sync',
							text: 'Right after connecting, the new device shows “Choose what this device syncs”: every folder with what would come here (“… comes here”), what only this device has (“… goes to your devices”) and the free space in the browser. Nothing is transferred until you choose “Start syncing”. Folders that reach the size from the settings (“large”) or don’t fit into the free space (“doesn’t fit”) are deselected at first – tick them if you want them here. “Later” keeps the device waiting; “Your devices” → “Choose folders …” brings the choice back.',
							tip: 'On a phone, deselect what you don’t need there (recordings, archives) – you can still open it live. Folders that exist only on the new device can’t be deselected: they always go to your other devices.',
							link: { href: '/help/settings#sync', label: 'Size from which to ask' }
						},
						folders: {
							title: 'Choosing folders',
							text: 'Under “Choose folders” you decide per device which folders it gets. Folders you deselect stay on the other devices and keep syncing there – only this device doesn’t get them, and its copy is deleted here. Leaving out a folder never deletes it anywhere else. A project of Screen Capture is one document and not in this list: it goes with the folder it lies in.',
							tip: 'Leave out large folders (e.g. screen recordings) on a phone with little space – you can still open them live.'
						},
						live: {
							title: 'Live from your devices',
							text: 'A folder this device doesn’t sync still shows up in Files, with a cloud instead of the folder icon. Opening it reads it live from one of your devices that has it – a hub or a browser with in-browser open. Every tool works there: open, save, upload, rename, delete (into the trash of that device). Videos play while they load, only the part you watch is fetched. The changes sync from that device to the others. If none of them is connected, Files says so and names where the folder is.',
							tip: 'For folders you rarely need on this device, leave them out and open them live. Sync the folder again (“Sync again on this device”) if you need it without the other devices.'
						}
					}
				},
				changes: {
					title: 'Changes, conflicts and deletions',
					items: {
						newer: {
							title: 'Changed on two devices',
							text: 'Every device knows which changes its version of a file contains. A device that merely still has an older version takes the newer one, from whichever of your devices it meets first – no copy, and no matter which clock says what. Only when a file was changed on two devices before either had the other’s change, both versions stay: the one changed later keeps the name and the other one is kept as a conflict copy next to it. A project of Screen Capture is one document: there the whole document as it was on this device is kept as a copy, e.g. “Trip (conflict Laptop)” next to “Trip”. Nothing is lost; look at both and delete the one you don’t need. Hidden data of the tools (such as the widgets of the Start Page or the settings) keeps no copy – there the later change holds. All your devices need the same version of in-browser for this; one that is older says so and waits for its update.',
							tip: 'Before you continue on a device that wasn’t open for a while, open in-browser on one of your other devices first and let it sync. Files warns you when this device is probably behind.'
						},
						open: {
							title: 'A file that is open',
							text: 'When a file you have open in a tool is changed elsewhere – on another device, in another tab or by another program – and you have no unsaved changes, the tool asks “… was changed elsewhere” before it shows the other version. Every tool asks the same way, once per version. If you do have unsaved changes, the tool keeps them and tells you (the Text Editor and the PDF Editor pause saving and let you choose in a bar).',
							options: {
								reload: { label: 'Reload', text: 'Shows the other version. Nothing of yours is lost – there were no unsaved changes.' },
								keep: { label: 'Don’t reload', text: 'Keeps showing your version. If you change it, the tool tells you before your version replaces the other one (Screen Capture writes over it).' },
								dontAsk: { label: 'Don’t ask again while it is open', text: 'Takes the same choice for further changes without asking, until you close the file. Opened again, it asks again.' }
							},
							tip: 'Working on the same file on two devices at once? Choose “Reload” and “Don’t ask again” on the one you only look at.'
						},
						safe: {
							title: 'Nothing changed in between is overwritten',
							text: 'Right before a device overwrites or deletes a file, it checks that the file is still the version it planned with. If you changed it in the meantime, your change stays and syncs on the next round.'
						},
						deletions: {
							title: 'Deleting',
							text: 'What you delete on one device is deleted on the others too and goes into the trash – also on a device that was off meanwhile, whichever of the others it meets first. A file changed on another device before it learned of the deletion stays. A deletion is remembered for 180 days; a device away for longer brings the file back. When many files were deleted at once on another device, Files asks first: “Delete here too”.'
						},
						large: {
							title: 'Large new folders wait',
							text: 'When a new folder would come to a device and it is larger than the size in the settings, or doesn’t fit into the browser’s free space, it waits: the side panel “Sync” in Files says “New folder … waits for your confirmation”, the footer of every tool “New folder … waits”. Everything else keeps syncing. The same applies to the folder on your computer: there, what comes into the browser counts. A hub never waits, it has the disk to itself.',
							options: {
								sync: { label: 'Sync', text: 'The folder comes to this device after all.' },
								exclude: { label: 'Exclude', text: 'This device leaves the folder out (it stays on the other devices, and here it opens live). For the folder on your computer: it stays in both places and just isn’t synced.' }
							},
							tip: 'Choose “Sync” if the device has the space and you want the folder offline; otherwise “Exclude”. If it asks too often, raise the size with “Change the limit”.',
							link: { href: '/help/settings#sync', label: 'Ask before syncing new folders larger than' }
						}
					}
				},
				trash: {
					title: 'Trash',
					items: {
						everywhere: {
							title: 'On all your devices',
							text: 'What you delete in Files – or a project in its tool – lands in the trash, on every device. So you can get it back on any of them: Files → “Trash” → “Restore”.'
						},
						keep: {
							title: 'How long',
							text: 'How long deleted items stay (30 days unless you change it) is set under “Settings” (the gear at the top right) → “Trash”, for all your devices.',
							link: { href: '/help/settings#trash', label: 'Choosing how long' }
						},
						folder: {
							title: 'In a folder on disk',
							text: 'In the synced folder on your computer and with a hub, the trash is the hidden folder “.in-browser-trash”. Files you delete in such a folder with another program are synced as deletions – the trash of your system keeps those.'
						},
						versions: {
							title: 'Earlier versions',
							text: 'When a sync replaces or deletes a file on a device because it changed elsewhere, the version that was there is kept on that device – not synced, so each device keeps its own. Files deleted that way (e.g. in the synced folder with another program) are in the trash marked “only on this device”; of a replaced file the version from before the last replacement is under “Earlier version …” in the menu of the file in Files. Only that one is kept per file – a file you save often elsewhere doesn’t fill the storage with its past. Restoring puts a copy next to the file, never over it. They stay as long as the trash keeps items; when the browser’s storage runs low, the oldest go first. The trash in Files shows how much the versions of replaced files take on this device, and “Empty trash” removes them too. A hub keeps them in the folder “versions” of its instance.',
							tip: 'Something you didn’t want got overwritten by a sync? Look under “Earlier version …” of that file on the device where you last had the right version.',
							link: { href: '/help/files', label: 'Earlier versions in Files' }
						}
					}
				},
				devices: {
					title: 'Managing devices',
					items: {
						remove: {
							title: 'Removing a device',
							text: 'In Files under “Your devices”, open the menu of a device and choose “Remove device”. It can no longer connect and gets nothing new. What it already has stays on it – deleting remotely isn’t possible.',
							tip: 'Lost a phone? Remove it right away from another device; the remaining devices then use new connection secrets.'
						},
						leave: {
							title: 'Disconnecting this device',
							text: '“Disconnect this device” stops syncing here. Your files stay on this device and on the others; you can connect it again later with a new key.'
						}
					}
				},
				privacy: {
					title: 'Privacy and security',
					items: {
						encrypted: {
							title: 'Encrypted end to end',
							text: 'Files travel encrypted from device to device: only your devices have the keys, and the meeting point that passes them on can’t read them. Each device has its own key pair that never leaves it; a device only joins with a one-time key from one of your devices.'
						},
						atRest: {
							title: 'On the devices themselves',
							text: 'On each device – in the browser, in the synced folder on your computer, on a hub – the files lie as they are, readable to whoever gets at that device. For what should stay unreadable there, use an encrypted folder: only its encrypted form ever travels and is stored, and it opens only with its password.',
							link: { href: '/help/connected#encrypted', label: 'Encrypted folders' }
						},
						meeting: {
							title: 'What third parties see',
							text: 'Every device – a hub too – keeps a connection to the meeting point of your devices, which Cloudflare runs as part of the website. It sees the IP address, the time and the amount of data, but not your files, file names or device names, and it stores nothing. Your devices don’t see each other’s IP address.',
							link: { href: '/data-protection', label: 'Who sees what' }
						}
					}
				},
				trouble: {
					title: 'When devices don’t connect',
					items: {
						meetingUnreachable: {
							title: '“The meeting point of your devices can’t be reached”',
							text: 'Shown in the device list in Files (with “More about this”) and in the menu of the sync symbol at the bottom right, which then shows the warning symbol. This device doesn’t reach the meeting point, so nothing syncs with your other devices right now. It is tried again by itself – check your internet connection. Your files on this device stay usable, and what was missed is caught up afterwards.'
						},
						meetingPaused: {
							title: '“Syncing with your devices is paused until …”',
							text: 'The meeting point is free and limited: it passes on at most 1 GB a day for your group of devices and 2 GB a day for one internet address (usually all devices behind the same router). Once that is used up, syncing pauses until the next day – the day changes at 00:00 UTC, the message names the time – and then goes on by itself. Nothing is lost, and there is nothing you have to do.',
							tip: 'Large amounts – recordings, archives? Leave such folders out on devices that don’t need them (“Choose folders”), or carry them with a folder on your computer that your own sync program covers. Without any daily amount: let your devices meet at a hub of your own.',
							link: { href: '/help/hub#meeting', label: 'The hub as meeting point' }
						},
						hubUnreachable: {
							title: '“The hub …, where your devices meet, can’t be reached”',
							text: 'Your devices meet at a hub in place of in-browser’s meeting point (“Sync settings” → “Meeting point”), and this device doesn’t reach it: the hub is off, its address doesn’t lead to it from this network, its certificate isn’t accepted, or the browser was not allowed to reach devices in the local network. Nothing syncs until it is back; it is tried again by itself.',
							link: { href: '/help/hub#meeting', label: 'The hub as meeting point' }
						},
						unreachable: {
							title: '“online, but not reachable”',
							text: 'Both devices reach the meeting point, but no connection between them came about yet. It is tried again by itself; nothing has to be set up in your network. If it stays that way, look at “Diagnostics” below.'
						},
						outdated: {
							title: '“Needs an update” or “Runs a newer version”',
							text: 'Devices only sync while they run the same version. “Needs an update”: the other device runs an older one – open in-browser there and reload the page. “Runs a newer version”: this device is the older one – reload this page. A hub updates itself within the hour.'
						},
						diagnostics: {
							title: 'Diagnostics',
							text: 'In Files, “Your devices” → “How it works” → “For experts” shows whether the meeting point is reached and how each device is connected. “Copy diagnostics” copies it for a bug report.'
						}
					}
				}
			} satisfies HelpContent
		},

		connected: {
			title: 'Connected folders',
			summary: 'Open a folder on your computer, a WebDAV server or S3 storage live in every tool, unlock encrypted folders – and share files with a guest',
			topics: {
				basics: {
					title: 'My files and Connected',
					items: {
						rule: {
							title: 'Two kinds of storage',
							text: '“My files” lie in the storage of your browser and travel with your devices. What stands under “Connected” is not part of them and never travels with your devices. A folder on your computer or a server stays where it is: in-browser opens it live, reads and saves right there and keeps no copy. What a guest share gives you is the one exception: it is copied into this browser so it works without the sharing device, kept apart from My files and deleted when the share ends. Disconnect either and nothing of it is left in the browser. An encrypted folder is the other way round: its encrypted files lie in My files and travel with them – only what you see decrypted under “Connected” stays in this browser.'
						},
						everywhere: {
							title: 'In every tool',
							text: 'Connected folders appear in Files in the panel “Folders” below My files and in the open and save dialog of the tools (the choice in front of the folder path). Every tool opens and saves there directly: texts in the Text Editor, PDFs in the PDF Editor, projects and recordings in Screen Capture. The start page of Screen Capture lists projects from connected folders once you have created or opened them there – connected folders are not searched, they can be large.'
						},
						notSynced: {
							title: 'Not synced',
							text: 'A connected folder is neither synced with your other devices nor with the folder you sync My files with. Each device has its own connections.',
							tip: 'Want a folder on your computer to hold a copy of My files? Use the sync with a folder instead (Files → “Sync” → “Folder on your computer”). Want to work on files where they are, e.g. a project folder of another program? Connect it.',
							link: { href: '/help/sync', label: 'Sync between your devices' }
						}
					}
				},
				use: {
					title: 'Connecting a folder',
					items: {
						connect: {
							title: 'Connect',
							text: 'In Files, click “Connect …” (tab “Connect”, or in the panel “Folders” below My files) and choose what to connect: “Folder on this computer …”, “WebDAV server …”, “S3 storage …” or “Encrypted folder in My files …” (below). For a folder, the browser asks whether in-browser may view and edit it; only Chrome and Edge on a computer can do this. Servers work in every browser, also on phones. The connection then appears in the panel “Folders” below My files with its name.'
						},
						access: {
							title: 'Access after a restart',
							text: 'Browsers usually ask again for access after a restart. The folder then shows “Allow access”; one click and it is back. Tools that save there say so in their save state, and their messages, open dialogs and start pages offer “Allow access” as well. If the browser says no, a message offers “Choose folder again”: pick the same folder, and the connection continues with its name and its remembered documents. If it doesn’t answer at all, the message offers “Reload page”; after that “Allow access” lets you pick the folder anew.',
							tip: 'Choose “Allow on every visit” when the browser asks – then it stays connected.'
						},
						manage: {
							title: 'Name and disconnecting',
							text: 'A connected folder is always shown with the name of the folder on your computer; a server with the name you gave it (“Edit …” in its menu changes it, together with address and sign-in data). “Disconnect” – in the menu of the connected folder (right-click in the panel “Folders”) or in the tab “Connect” while it is open – removes it from in-browser without deleting anything in it.'
						},
						deleting: {
							title: 'Deleting',
							text: 'A connected folder has no trash of in-browser. Deleting there asks first and then deletes for good; the trash of your system doesn’t get it either. On a server it is gone as well – Nextcloud and ownCloud keep deleted files in their own trash on the server.'
						}
					}
				},
				servers: {
					title: 'WebDAV and S3',
					items: {
						webdav: {
							title: 'WebDAV server',
							text: '“Connect …” → “WebDAV server …” asks for the address of a folder on the server, your user name and password. For Nextcloud the address is shown under “Files settings” → “WebDAV”, e.g. https://cloud.example.com/remote.php/dav/files/anna/. “Connect” tries it first and keeps the connection only when the folder can be listed.',
							tip: 'Use an app password (Nextcloud, ownCloud: Settings → Security) instead of your real password – you can revoke it any time without changing anything else.'
						},
						s3: {
							title: 'S3 storage',
							text: '“Connect …” → “S3 storage …” takes a bucket of Amazon S3, Cloudflare R2, Backblaze B2, Wasabi, MinIO or other S3-compatible storage. “Provider” fills in endpoint, region and addressing; for R2 put your account ID into the endpoint. “Folder in the bucket” opens only that folder; empty, the whole bucket.',
							options: {
								bucket: { label: 'Bucket and region', text: 'As shown by your provider. R2 takes “auto” as region.' },
								pathStyle: { label: 'Bucket in the path (path-style addresses)', text: 'On for MinIO and most self-hosted storage; off for AWS (the default of each provider is preset).' },
								keys: { label: 'Access key ID and secret access key', text: 'Create a key that may only read and write this bucket.' }
							},
							tip: 'Give in-browser its own key with access to this one bucket only – if the device is lost, you delete just that key.'
						},
						cors: {
							title: 'The server must allow the browser (CORS)',
							text: 'A browser may only talk to a server that allows in-browser. Without that, “Connect” says “The server can’t be reached, or it doesn’t allow access from the browser (CORS)”. For S3, add a CORS rule to the bucket that allows the origin of in-browser (shown below), the methods GET, HEAD, PUT, POST and DELETE, all headers and exposes the header ETag. For WebDAV, the server must answer the methods OPTIONS, PROPFIND, GET, PUT, MKCOL, DELETE and MOVE from that origin and allow the headers Authorization, Depth, Destination, Overwrite, Range, If-Match and Content-Type.',
							code: s3Cors
						},
						https: {
							title: 'HTTPS only',
							text: 'Browsers don’t let an HTTPS site use a plain HTTP server, so a NAS at http://192.168.… can’t be connected. Use its HTTPS address with a valid certificate. A server on this computer (http://localhost) works.'
						},
						secrets: {
							title: 'Password and keys',
							text: 'The password or secret key stays on this device, encrypted with a key the browser keeps and never hands out. It is never synced – connect the server on each device you want it on. If the server refuses them later, messages offer “Change sign-in data”.'
						},
						changes: {
							title: 'Changes on the server',
							text: 'A server doesn’t tell the browser when something changes there. Files looks again when you come back to the tab and every 30 seconds while it is open.'
						}
					}
				},
				encrypted: {
					title: 'Encrypted folders',
					items: {
						what: {
							title: 'Encrypted folders (gocryptfs)',
							text: 'An encrypted folder lies in My files, but everything in it is stored encrypted – names and contents. So it travels with your devices, into the synced folder on your computer and to a hub only in its encrypted form. Once you unlock it with its password, it shows decrypted under “Connected” as “Name (encrypted)”, and every tool opens and saves there like in any folder; what you save is encrypted before it is written. Which format it is stored in you choose when you create it – gocryptfs or Cryptomator; with the same password the folder then opens on a computer (and with Cryptomator on phones) too. Unlocking finds the format by itself, so folders those programs made open here as well.',
							tip: 'Use it for what should stay unreadable wherever your files go – a device that is lost, the folder on your computer, a home server with a hub. For everyday files My files are enough.'
						},
						create: {
							title: 'Creating one',
							text: 'In Files, open the folder of My files it should go into and choose “New encrypted folder …” (tab “Home”, group “New”, or the tab “Connect”). Give it a name, choose the “Format” and type a password of at least 8 characters, twice. Then the master key is shown once: if you forget the password, only it opens the folder (gocryptfs on a computer takes it with “-masterkey”). Write it down or keep it with “Copy” in a password manager – in-browser doesn’t keep it and can’t show it again. “Done” opens the new folder.',
							options: {
								gocryptfs: { label: '“gocryptfs” (default)', text: 'Opens on a computer with gocryptfs (Linux, macOS) or cppcryptfs (Windows). Names and contents are encrypted; how many files and folders there are and roughly how large they are stays visible. You get a master key to write down.' },
								cryptomator: { label: '“Cryptomator”', text: 'Opens with Cryptomator on computers and phones. Names, contents and how the folders nest are encrypted. No key is shown here: make its recovery key in Cryptomator (in the vault options).' }
							},
							tip: 'Choose gocryptfs when you use Linux or a home server, Cryptomator when you also want to open the folder on a phone or already use Cryptomator. A forgotten password without the master key (gocryptfs) or recovery key (Cryptomator) means the folder can’t be opened by anyone, also not by in-browser – keep it before you put anything in.'
						},
						unlock: {
							title: 'Unlocking',
							text: 'Opening an encrypted folder in My files shows its encrypted files and a line above them with “Unlock …”; the same is in the tab “Connect”. Or choose “Connect …” → “Encrypted folder in My files …” and pick the folder – where everything else is connected. Type the password and choose “Unlock” – it takes a moment, then Files shows the folder decrypted. A folder unlocked before shows under “Connected” with “Unlock …” while it is locked; tools that open a document in it offer “Unlock …” in their messages too. A gocryptfs folder made on a computer opens the same way once it lies in My files on this device – e.g. through the synced folder on your computer; in a folder this device leaves out, it can’t be unlocked.',
							options: {
								session: { label: 'Without “Remember on this device” (default)', text: 'It stays unlocked in every tab of this browser until the last in-browser tab closes; then it asks for the password again.' },
								remember: { label: '“Remember on this device”', text: 'The master key is kept in this browser, encrypted with a key the browser never hands out, and the folder unlocks by itself – no waiting for the password check. It never leaves this device. Whoever uses this browser can open the folder.' }
							},
							tip: 'Remember it only on your own device with a screen lock and your own user account – never on a shared or borrowed computer.'
						},
						lock: {
							title: 'Locking and disconnecting',
							text: '“Lock” – in the menu of the folder under “Connected” or in the tab “Connect” while it is open – locks it in every tab of this browser and forgets a remembered key. “Show encrypted files” in the same menu goes to the folder in My files. “Disconnect” removes the entry under “Connected”; the folder and everything in it stay in My files.'
						},
						deleting: {
							title: 'Deleting and the trash',
							text: 'What you delete in an encrypted folder goes into the trash of My files, still encrypted – the message offers “Undo”. In the trash it shows with its encrypted name below the folder it came from; restoring puts it back, and it shows decrypted again.'
						},
						private: {
							title: 'Nothing decrypted is kept',
							text: 'in-browser writes only the encrypted form into the browser’s storage. Documents in an encrypted folder don’t appear under “Recently opened” of the tools, and the dialogs don’t remember its folders. The Text Editor keeps unsaved changes of such a file only in memory (it saves a second after typing anyway). An export of Screen Capture from a project in it is removed from the browser when the export dialog closes – keep it with “Download” or “Save in Files …” before.'
						},
						limits: {
							title: 'What it opens',
							text: 'gocryptfs: folders of version 1.3 and later with its usual settings (AES-GCM) – not those made with “-xchacha”, “-aessiv”, “-plaintextnames”, “-deterministic-names”, “-fido2”, “-tpm2” or in reverse mode. Cryptomator: vaults of format 8 (Cryptomator 1.6 and later) – not vaults of Cryptomator Hub and none older; symbolic links in them don’t show. Files says so when it can’t open one. Files that are no encrypted names – e.g. conflict copies a sync made of encrypted files – don’t show in the decrypted folder. When a folder of a Cryptomator vault goes into the trash, its contents stay encrypted in the vault, so restoring brings them back; once the trash entry is gone they still take space there – the vault check of Cryptomator can remove them.'
						}
					}
				},
				share: {
					title: 'Sharing with a guest',
					items: {
						start: {
							title: 'Share a folder or a file',
							text: 'Choose “Share …” in the menu of a folder or file in Files, “Share a folder …” under “Shares” in its sidebar – or “Share …” on the tab “File” of the PDF Editor, the Text Editor and Screen Capture for the open document. Pick what the guest may and how long it lasts, then “Share”: the dialog shows a link and a QR code, and “Show four words” gives words to type instead. The guest opens it in any current browser – no account, not one of your devices. What you share is copied into the guest’s browser and kept in sync with this device while in-browser is open here; a single file opens there right away in its tool, and the guest gets only that file, never what lies next to it.',
							options: {
								view: { label: '“View only” (default)', text: 'Open, preview and download. Nothing changes here.' },
								edit: { label: '“Edit”', text: 'Also save, upload, rename and delete. What the guest deletes goes into the trash here; a shared file itself can’t be deleted or moved.' }
							},
							tip: 'Share for viewing to hand over photos or documents – or a presentation to a computer at a projector; choose “Edit” when the guest should bring files back.'
						},
						words: {
							title: 'Four words instead of the link',
							text: 'A computer without a camera can’t scan the QR code, and the link is long to type. “Show four words” in the share dialog shows four short words in your language. On the other computer, open in-browser, choose “Connect …” in Files (below My files in the panel “Folders”, or the tab “Connect”), then “A share by four words …”, and type them – in German or English, upper or lower case, ä or ae alike; the word being typed is completed. The words work once and for 10 minutes; “New words” makes new ones. They only hand the share’s real key over: nobody can guess them in time, and after use they open nothing. If your devices meet at a hub of your own, the dialog shows the words as an address to type into the browser too; who enters only the words names the hub’s host name with them.',
							tip: 'Read the words out or show your screen – they never travel over a chat. If they ran out before the other side typed them, just make new ones.'
						},
						valid: {
							title: 'How long and for whom',
							text: 'When you share, you choose how long it lasts: an hour, a day (default), a week, or until you end it – a forgotten share ends by itself. One browser at a time can use it: while a guest is connected, a second browser is told the share is open in another browser and tries again by itself. So whoever has the link gets in while nobody else is – give it only to your guest and end shares you no longer need. Keep in-browser open on this device until the guest has everything and whenever changes should travel. What the guest already has stays usable there while this device is away.'
						},
						guest: {
							title: 'As a guest',
							text: 'A link to a share asks first (“Open this share?”): opening it connects your browser to the device of whoever made the link and copies what is shared onto yours – so choose “Open share” only when you know who the link is from. If another share is open in this browser, it is closed and its copy deleted; the question says so. A shared folder then appears in Files in the panel “Folders” below My files as “Folder from” whoever shares it – the name from their settings (“Profile” → “Your name”), else their device’s –, with a lock if you may only view – then the menus there have no “Cut”, “Duplicate”, “Move to …”, “Rename” or “Delete”, and nothing can be dropped or uploaded into it. You can open the files in every tool, download them or copy them into your own files. What is shared is copied into your browser and kept in sync with the sharing device; a line above the list says what is happening (“Fetching the share …”, or that the sharing device can’t be reached right now – then you see the share as it last was and can go on using it). Before a share that is large (1 GB by default, the setting “Ask before syncing new folders larger than” under “Sync”) or doesn’t fit your browser’s free storage is fetched, you are asked: “Fetch” starts it. Your browser remembers the share – also after it was closed – until it ends, runs out or you choose “Disconnect”. When the sharing device ends it, you see “The share has ended.” right away and its copy is deleted from your browser – “Remove” takes the entry away; what you copied into your own files stays.'
						},
						copies: {
							title: 'What stays with the guest',
							text: 'Everything you share is copied into the guest’s browser – you gave it to them on purpose, and so it still opens when this device can’t be reached. With “View only” the copy only follows this device: the guest can’t change it there, and nothing of theirs ever comes back. With “Edit” changes travel both ways; if both sides changed the same file, the newer version holds and the other is kept next to it as a copy named “(conflict …)”. The copy lies apart from the guest’s own files: it is not part of their “My files”, never syncs to their other devices and never lands in a folder on their computer. It is deleted when the share ends or runs out, or when the guest chooses “Disconnect” – unless the guest’s browser isn’t opened again, then it is deleted the next time it is. What the guest copied into their own files or downloaded stays with them.',
							tip: 'Share with a duration when you hand files to a computer that isn’t yours – the copy goes with the share. Share only what the guest may keep: a copy made while the share lasted can’t be taken back.'
						},
						live: {
							title: 'Live with a guest or your devices',
							text: 'When the guest – or one of your own devices – starts something live with what you share, e.g. presents a PDF or plays pictures in the Media Player, every in-browser tool on your side says so in a message (“Your guest presents …”) with the way in (“Remote control”) – in a tab that was in the back as soon as you come back to it; while it lasts, the menu of the sync symbol at the bottom right lists it too. These live connections go through the meeting point like the share itself, on connections of their own – a large transfer doesn’t hold them up – and need in-browser open on both. The page you open for it takes over the connections of this browser from its other tabs, so a phone keeps them even when those tabs sleep.',
							link: { href: '/help/pdf-editor#present', label: 'Presenting with a remote control' }
						},
						end: {
							title: 'Ending a share',
							text: 'Your active shares are in Files under “Shares”, with a dot that turns green while a guest is connected. A click shows the link and QR code again; right-click (or press and hold) for “End share”. Ending disconnects the guest at once and tells them so; nothing of what you shared changes. A share with a duration ends by itself.'
						}
					}
				}
			}
		},
		hub: {
			title: 'Hub: an always-on device',
			summary: 'Keep your files syncing on a computer or home server, even when no browser is open',
			topics: {
				about: {
					title: 'What it is',
					items: {
						what: {
							title: 'An always-on device',
							text: 'Your devices only sync while at least two of them have in-browser open. The hub is a small program for a computer or home server that is always on: it joins your devices like a browser and keeps the files in an ordinary folder. Changes then reach your other devices even when they are never online at the same time, and you can work in that folder with any program.'
						},
						meeting: {
							title: 'Through the meeting point',
							text: 'The hub keeps a connection to the meeting point of your devices, as a browser does, and meets them there. Nothing has to be opened or forwarded for it – it only needs to reach the website. What it exchanges is encrypted from device to device and counts towards the amount of data the meeting point passes on per day. A hub can also be the meeting point itself – then no daily amount applies and nothing between your devices passes the website.',
							link: { href: '/help/hub#meeting', label: 'The hub as meeting point' }
						},
						needs: {
							title: 'What you need',
							text: 'A computer with Linux, macOS or Windows that stays on, with Node.js 26 or newer. No root or admin rights are needed.',
							tip: 'Updating or removing a Node.js version doesn’t stop the hub: it takes the newest one installed every time it starts – also one of nvm, fnm, Volta, asdf, mise or Homebrew.'
						}
					}
				},
				install: {
					title: 'Install',
					items: {
						unix: {
							title: 'Linux and macOS',
							text: 'Run this in a terminal:',
							code: install.unix
						},
						windows: {
							title: 'Windows',
							text: 'Run this in PowerShell:',
							code: install.windows
						},
						where: {
							title: 'What it installs',
							text: 'The starter for your user only – in “~/.local/share/in-browser-hub”, on Windows in “%LOCALAPPDATA%\\in-browser-hub” – and the command “in-browser-hub” (on Linux and macOS a link in “~/.local/bin”). The sync itself is loaded and kept up to date by the starter.'
						}
					}
				},
				pair: {
					title: 'Connect and run',
					items: {
						link: {
							title: '1. Get a link',
							text: 'In Files on one of your devices, open “Your devices” → “Add device” and choose “Copy link”.'
						},
						pair: {
							title: '2. Add the computer',
							text: 'The command asks for the link: paste it there and press Enter. “home” is the name of this instance; the computer appears among your devices under its own name.',
							code: 'in-browser-hub pair home',
							tip: 'The link is a key. Typed when asked, it stays out of your shell’s history and out of the list of running programs that other users of the computer can see. It may also follow the name (“pair home "<link>"”), e.g. in a script.'
						},
						service: {
							title: '3. Keep it running',
							text: 'Installs a background service: a systemd user service on Linux, a task at logon on Windows.',
							code: 'in-browser-hub install home',
							tip: 'On Linux, a user service stops when you log out. On a server, allow it to keep running with “loginctl enable-linger $USER”.'
						},
						commands: {
							title: 'Commands',
							text: 'All commands take the name of the instance.',
							options: {
								pair: { label: 'pair <name>', text: 'Adds a new instance as a device and asks for the link from “Add device”. “--folder <dir>” picks the synced folder (default: inside the data folder), “--name <device name>” the name your devices see, “--exclude <folder>” leaves a folder of My files out (repeat it for more, e.g. “--exclude Videos --exclude Photos/2019”). Without “--exclude” the computer gets everything.' },
								listen: { label: 'listen <name> --host <host name>', text: 'Gives the instance a web server and makes it a meeting point: “--cert <file> --key <file>” or “--behind-proxy”, “--port <port>” where it listens on another port than the one in the host name; “--off” takes it away.' },
								setup: { label: 'setup <name>', text: 'Adds an instance with a web server as a device without the website: shows the address and a setup key for “Own hub …” in Files. Takes “--folder”, “--name” and “--exclude” like “pair”.' },
								friend: { label: 'friend add|list|remove <name> [<friend>]', text: 'Access keys for other people whose devices may meet through this hub; “--limit <GB a day>” with “add”.' },
								run: { label: 'run <name>', text: 'Runs an instance in the foreground, e.g. to watch it.' },
								install: { label: 'install <name>', text: 'Runs it in the background and at every start. “uninstall <name>” stops that and keeps the data.' },
								remove: { label: 'remove', text: 'Takes the hub off this computer: the background services of all instances, the command and the data folder with each instance’s key – also the firewall rule an earlier version made. It asks first, and then for each synced folder whether it goes too – without a “y” it stays. Node.js stays installed.' },
								status: { label: 'status [<name>]', text: 'Shows devices, folder, trash and earlier versions of one or all instances.' },
								update: { label: 'update', text: 'Looks for a new version now instead of within the hour.' }
							}
						},
						several: {
							title: 'Several people, one server',
							text: 'Each instance is a device of its own with its own folder. One server can keep the files of several people: “pair anna …”, “pair ben …”.'
						},
						logs: {
							title: 'Logs',
							text: 'On Linux with “journalctl --user -u in-browser-hub@home -f”; on every system in the file “hub.log” in the folder of the instance. It names which devices are online, when one signed in, and how long each sync with a device took – the hub syncs with one device at a time, the others wait that long. No file names, except for conflict copies.'
						},
						remove: {
							title: 'Removing it',
							text: 'Remove the computer in Files under “Your devices” like any other device; the instance then stops by itself. To take the hub off the computer as well, run “in-browser-hub remove”.',
							code: 'in-browser-hub remove'
						},
						trash: {
							title: 'Trash in the folder',
							text: 'The trash of your devices is the hidden folder “.in-browser-trash” inside the synced folder: one folder per deleted item. The hub empties it after the time chosen in Files. Files you delete in the folder yourself are synced as deletions – your system’s trash keeps them.',
							link: { href: '/help/sync#trash', label: 'How the trash works' }
						}
					}
				},
				meeting: {
					title: 'The hub as meeting point',
					items: {
						what: {
							title: 'In place of the website’s meeting point',
							text: 'Your devices meet at a meeting point that passes their encrypted data on. By default that is the one of the in-browser website, with a limited amount of data per day. A hub can be the meeting point instead: it gets a small web server under a host name of yours, and your devices, your guests and the address with four words go through it. Nothing between your devices passes the website or Cloudflare then, and no daily amount applies. A group of devices has exactly one meeting point.',
							options: {
								site: { label: 'in-browser’s meeting point (default)', text: 'Nothing to set up; works from every network. Limited per day – beyond that the sync pauses until the next day.' },
								hub: { label: 'Your own hub', text: 'No limit and nothing passes Cloudflare. You need a host name, a certificate and an open port (below), and every device must reach that address – if the hub is off or can’t be reached, nothing syncs until it is back.' }
							},
							tip: 'Choose your own hub when you sync a lot or want your data to pass only your own computer. A hub that only your home network reaches leaves devices on the road without sync – give it an address that works from outside too if you sync there.'
						},
						stays: {
							title: 'What still comes from the website',
							text: 'The pages of in-browser themselves are still loaded from the website, as are the hub’s updates. And when devices that already sync move to a hub, the others learn the new meeting point where they met before: each of them looks there for 30 days, for that notice only – files never travel there any more.'
						},
						needs: {
							title: 'What the hub needs for it',
							text: 'A host name your devices reach the hub by (e.g. “hub.example.org”), a port that is open for it (443, or another one named with the host: “hub.example.org:8443”) – in the firewall of the computer and, from outside, forwarded in the router; the hub opens neither by itself – and a certificate for that name. Browsers connect only to a hub whose certificate they accept.',
							options: {
								cert: { label: 'Its own certificate', text: '“--cert <file> --key <file>”: the hub serves https itself and reads the files anew when they change (a renewed certificate needs no restart). The files must be readable for your user.' },
								proxy: { label: 'Behind a web server', text: '“--behind-proxy”: a web server on the same computer has the certificate and passes the requests on. The hub then listens on this computer only.' }
							},
							tip: 'Guests open a share only if the certificate is one every browser accepts (a public one, e.g. from Let’s Encrypt). With a private certificate only devices you installed it on reach the hub – enough for your own devices, not for guests.'
						},
						listen: {
							title: '1. Give the hub its web server',
							text: '“--host” is the name your devices use, with the port if it isn’t 443; “--port” is the port the hub listens on if that differs (e.g. behind a web server). “listen <name> --off” takes the web server away again – choose another meeting point in Files first.',
							code: 'in-browser-hub listen home --host hub.example.org --cert /path/fullchain.pem --key /path/privkey.pem'
						},
						setup: {
							title: '2. Add the hub without the website',
							text: 'For a hub that is not one of your devices yet: the command shows the address and a setup key (20 characters, valid once, for 24 hours, while the command runs). In Files open “Sync settings” → “Meeting point” → “Own hub …”, enter both, choose “Check” and then “Meet here”. The hub becomes one of your devices and their meeting point in one step. Then keep it running with “in-browser-hub install home”. “--folder”, “--name” and “--exclude” work as with “pair”.',
							code: 'in-browser-hub setup home'
						},
						existing: {
							title: 'A hub that is one of your devices already',
							text: 'Give it its web server with “listen”, restart it (“in-browser-hub uninstall home”, then “in-browser-hub install home”), and in Files enter only its address under “Own hub …” – the key field stays empty. “Check” says “This is your hub …”; “Meet here” moves your devices. “Use the default” moves them back to in-browser’s meeting point; keep the hub running until every device was on once.'
						},
						others: {
							title: 'More devices and guests',
							text: 'Nothing changes in how you add a device or share: the link from “Add device” and the link of a share name the hub, and the device or guest meets you there. The four words of a share become an address to type, “https://hub.example.org/w/” followed by the words – the hub leads the browser into Files; it gets the words and never the key. Who has only the words enters them under “A share by four words …” together with the hub’s host name.'
						},
						locked: {
							title: 'Locked against others',
							text: 'The hub lets nobody in who merely knows its address. A connection gets only into a room that is open: the rooms of your devices, and those one of your signed-in devices opens for adding a device or for a share, for as long as it stays connected. Repeated tries from one address are turned away for a minute. The hub passes on only encrypted data it can’t read – also yours.'
						},
						friends: {
							title: 'Letting friends use it',
							text: 'Somebody else’s devices can meet through your hub too, without being your devices: “friend add” shows an access key (26 characters) to hand over with the address. They enter both in Files under “Own hub …”. You see nothing of their files – the hub passes their encrypted data on. “--limit <GB a day>” caps what is passed on for that key per day; “friend list home” shows the keys’ owners, “friend remove home Anna” takes a key back (devices connected at that moment stay until they connect anew).',
							code: 'in-browser-hub friend add home Anna --limit 5',
							tip: 'A friend can pass the key on. Set a limit, and take the key back when it is no longer needed.'
						},
						nginx: {
							title: 'Behind nginx',
							text: 'When a web server with a certificate runs on the computer already, let it pass the hub’s host name on. Start the hub with “in-browser-hub listen home --host hub.example.org --port 8480 --behind-proxy” and give nginx a server like this one (host name, certificate paths and port are yours). nginx sets “X-Real-IP” itself, replacing what a visitor sends – the hub needs it to tell visitors apart; the long timeouts and the buffering turned off are for the connections that stay open. Then choose “Check” in Files.',
							code: 'map $http_upgrade $connection_upgrade {\n    default upgrade;\n    \'\'      close;\n}\n\nserver {\n    listen 443 ssl;\n    listen [::]:443 ssl;\n    server_name hub.example.org;\n\n    ssl_certificate     /etc/letsencrypt/live/hub.example.org/fullchain.pem;\n    ssl_certificate_key /etc/letsencrypt/live/hub.example.org/privkey.pem;\n\n    location / {\n        proxy_pass http://127.0.0.1:8480;\n        proxy_http_version 1.1;\n        proxy_set_header Upgrade    $http_upgrade;\n        proxy_set_header Connection $connection_upgrade;\n        proxy_set_header Host       $host;\n        proxy_set_header X-Real-IP  $remote_addr;\n        proxy_read_timeout 1h;\n        proxy_send_timeout 1h;\n        proxy_buffering off;\n    }\n}'
						},
						local: {
							title: 'A hub in your home network',
							text: 'A page from the internet that connects to a device in your own network needs your permission in current browsers: Chrome, Edge and Firefox ask whether in-browser may reach devices in the local network when the connection is first made. Allow it – without it the hub counts as not reachable. With an address that leads to the hub over the internet, no question comes.'
						},
						trouble: {
							title: 'When the hub can’t be reached',
							text: 'Files and the sync symbol then say that the hub where your devices meet can’t be reached, and nothing syncs – there is no second way. Check that the hub runs (“in-browser-hub status”), that the port is open, that the certificate is valid for the name, and “hub.log” in the folder of the instance: it names its meeting point when it starts.'
						}
					}
				},
				jobs: {
					title: 'Besides the sync: feeds and weather',
					items: {
						what: {
							title: 'What it fetches for you',
							text: 'Many news feeds can’t be read by a web page: their server doesn’t allow it. The hub fetches the feeds of your Start Page for you – at the interval chosen in the feed widget, also while no browser is open – and the entries reach your devices with the sync. It also fetches the weather of your weather widgets from Open-Meteo – the browser can do that itself while the Start Page is open, the hub keeps it current when none is. It does nothing else on the web and fetches only what one of your devices asked for; guests of a share can’t ask it.',
							link: { href: '/help/start#feeds', label: 'Feeds on the Start Page' }
						},
						servers: {
							title: 'Which servers it reaches',
							text: 'Only the addresses of your feeds and Open-Meteo (for the places of your weather widgets, rounded to about 1 km), only over https, without cookies. It never connects to an address in your home network or on the computer itself, also not when a feed server redirects there. The feed server sees the public IP address of the hub’s network.'
						},
						older: {
							title: 'An older hub',
							text: 'A hub from before this function keeps syncing and leaves feeds and weather alone (the browser then fetches the weather itself); it gets the function with its next update (within the hour). The Start Page then says “Your hub needs an update to fetch feeds.”'
						}
					}
				},
				outside: {
					title: 'Network',
					items: {
						why: {
							title: 'Nothing to open',
							text: 'The hub reaches your devices through the meeting point, from any network that reaches the website. It needs no open port, no forwarding in the router and no firewall rule – unless you make it the meeting point itself: then exactly the one port of its web server must be reachable, which you open yourself. A port forwarding you set up in your router for an earlier version can go; the firewall rule “in-browser hub” an earlier version made is no longer used – “in-browser-hub remove” takes it away with the hub.'
						},
						debug: {
							title: 'Finding the cause',
							text: 'Set IN_BROWSER_DEBUG=1 in the environment of the service (Linux: “systemctl --user edit in-browser-hub@home”, then “Environment=IN_BROWSER_DEBUG=1” under “[Service]”): the log then tells more about the connection and the sync.'
						}
					}
				},
				security: {
					title: 'Updates and security',
					items: {
						updates: {
							title: 'Updates',
							text: 'The starter looks for a new version every hour, and right away when another device runs a newer one. It waits until a running sync is done. If a new version keeps crashing, it goes back to the previous one and skips the broken one.'
						},
						signed: {
							title: 'Signed',
							text: 'A version is only taken with a valid signature of the release key, and every file only with its signed checksum. Whoever controls the website alone can’t run code on your computer – and can’t bring back an old version either: the hub never takes one built before the version it has. The installer itself is trusted on first use, like any installer you download.'
						},
						sandbox: {
							title: 'Sandboxed',
							text: 'The sync runs in Node’s permission model: it can only read and write its own data and the synced folder (and read the certificate files of its web server, if it has one), plus use the network. Whatever one of your devices asks for, it reaches nothing outside the synced folder – also not through links (shortcuts) in it that lead elsewhere – and nothing in a folder you left out with “--exclude”. A file that would leave less than 512 MB free on the disk of the synced folder is refused, so the computer never runs full.'
						},
						meeting: {
							title: 'Only your devices',
							text: 'The hub is a device like your others: it joins only with a one-time key, and the devices check each other with their own keys. What passes the meeting point is encrypted with keys only the two devices have, so nobody in between can listen in.'
						},
						unencrypted: {
							title: 'Files on disk',
							text: 'The files are stored unencrypted in the folder, like any other file on that computer.',
							tip: 'On a laptop or a computer others can get at, turn on the disk encryption of your system – or keep what is sensitive in an encrypted folder: the hub only ever gets its encrypted form.',
							link: { href: '/help/connected#encrypted', label: 'Encrypted folders' }
						}
					}
				}
			} satisfies HelpContent
		},

		settings: {
			title: 'Settings',
			summary: 'Your name, how long the trash keeps things, where screenshots go – for all your devices',
			topics: {
				open: {
					title: 'Opening the settings',
					items: {
						where: {
							title: 'The gear at the top right',
							text: 'Every tool and the page with all tools have a gear at the right end of the top bar. It opens “Settings”: the categories on the left, the settings of the chosen one on the right; on a phone the categories first, then the chosen one as a page of its own (the arrow goes back). Some places open a category directly, e.g. “Change” next to your name in the comments of the PDF Editor.'
						},
						saved: {
							title: 'Saved right away, on all devices',
							text: 'There is no “OK”: every change counts at once. The settings are kept with your files and sync like them – to your other devices, into the synced folder on your computer and to a hub. Only the theme (light, dark) is chosen per device, with the switch next to the gear.',
							link: { href: '/help/sync', label: 'How syncing works' }
						}
					}
				},
				profile: {
					title: 'Profile',
					items: {
						name: {
							title: 'Your name',
							text: 'Where a tool writes a name, it takes this one – for example as the author of your comments and replies in the PDF Editor, which others see in Acrobat or PDF-XChange too. Empty: no name is written.',
							tip: 'Use the name the people you share files with know you by, e.g. your full name at work.'
						}
					}
				},
				trash: {
					title: 'Trash',
					items: {
						days: {
							title: 'Remove deleted items for good after',
							text: 'How long what you delete stays in the trash before it is removed by itself – on every device and on a hub.',
							options: {
								d7: { label: '7 days', text: 'Frees space soon; a mistake has to be noticed within a week.' },
								d30: { label: '30 days (default)', text: 'Enough time to notice a mistake, without filling the storage for long.' },
								d90: { label: '90 days', text: 'For documents you rarely look at; deleted media keep using space for a long time.' },
								never: { label: 'Never', text: 'Nothing is removed by itself – you empty the trash yourself (Files → “Trash”).' }
							},
							tip: 'Keep 30 days. Take 7 days if storage gets tight (large recordings), 90 days or “Never” if you work with documents you only check now and then.'
						}
					}
				},
				folders: {
					title: 'Folders',
					items: {
						screenshots: {
							title: 'Folder for screenshots',
							text: 'Where a tool keeps a new screenshot without asking – today Screen Capture, when you paste a picture on its overview. “Choose …” opens the folder dialog; the folder is created when it is first used. Default: “Screenshots” at the top of My files.',
							tip: 'Keep the default if you rarely look back at screenshots. Choose a folder that syncs to your computer if you want to find them there too.',
							link: { href: '/help/screen-capture', label: 'Screen Capture' }
						}
					}
				},
				sync: {
					title: 'Sync',
					items: {
						askAbove: {
							title: 'Ask before syncing new folders larger than',
							text: 'A new folder that would come to a device and is at least this large waits for your confirmation – when a device starts syncing and later whenever such a folder appears. A folder that doesn’t fit into the browser’s free space always waits, whatever you choose here.',
							options: {
								mb100: { label: '100 MB', text: 'Asks often – for phones with little space.' },
								gb1: { label: '1 GB (default)', text: 'Documents and photos flow freely; recordings and archives wait.' },
								gb10: { label: '10 GB', text: 'Only very large folders wait.' },
								never: { label: 'Never ask', text: 'Every new folder comes at once, as long as it fits.' }
							},
							tip: 'Keep 1 GB. Take 100 MB if one of your devices is a phone that is often full, “Never ask” if all your devices have plenty of space.',
							link: { href: '/help/sync', label: 'Sync between your devices' }
						}
					}
				}
			}
		},
		install: {
			title: 'Install, offline and browsers',
			summary: 'Use in-browser like an app, without internet, in the browser you have',
			topics: {
				install: {
					title: 'Install as an app',
					items: {
						how: {
							title: 'How',
							text: 'When your browser offers it, add in-browser like a program: in Chrome and Edge on a computer the install icon in the address bar, on Android “Install app” in the browser menu, on iPhone and iPad “Share” → “Add to Home Screen”, in Safari on the Mac “File” → “Add to Dock”. The app then opens in its own window.'
						},
						which: {
							title: 'The whole suite or one tool',
							text: 'Installed from the page with all tools, you get in-browser with all tools. Each tool can also be installed on its own – then it opens straight into that tool.',
							tip: 'Install the whole suite: only the app “in-browser” appears in the share menu and under “Open with” of your device. An app of a single tool doesn’t.'
						},
						links: {
							title: 'Links to other sites',
							text: 'A link from the installed app to another site (a feed entry or a link on the start page, a search) opens in a new tab of your browser on a computer. On Android it opens in a view over the app – that is how Android shows other sites from an app: “Open in Chrome” (or your browser) in the view’s ⋮ menu moves the page into the browser, the back button returns to the app.'
						}
					}
				},
				system: {
					title: 'With the other apps of your device',
					items: {
						share: {
							title: 'Share to in-browser',
							text: 'On Android, the installed app “in-browser” appears in the share menu of other apps. Share a PDF and it opens in the PDF Editor, a text file or a text in the Text Editor; a JW Library backup or playlist is kept in JWL Files without being opened; other files land in Files. Before it is kept, you choose where – the file is copied into your files, nothing is uploaded.',
							options: {
								where: { label: 'Where it works', text: 'Chrome and Samsung Internet on Android, with in-browser installed. Not on iPhone and iPad – there, save the file and upload it in Files.' }
							}
						},
						openWith: {
							title: 'Open with in-browser',
							text: 'On a computer, “Open with” → “in-browser” opens PDFs in the PDF Editor and text files in the Text Editor – also from the download bar of the browser, and as the default app if you choose it. A PDF is copied into your files first (you choose where), a text opens as a new text that you save where you like. A JW Library backup or playlist is copied into your files and listed in JWL Files, not opened. The file on your computer stays as it was.',
							options: {
								where: { label: 'Where it works', text: 'Chrome and Edge on a computer, with in-browser installed. The first time, the browser asks whether in-browser may open such files.' }
							}
						},
						send: {
							title: 'Send to another app',
							text: '“Send …” in the tab “File” of the PDF Editor and the Text Editor, in Files (tab “Share”, the menu of files) and in the PDF Editor’s “Export …” gives files to another app of your device – mail, a messenger, JW Library. Unlike “Share …”, which opens a file for a guest in their browser, the app gets a copy.',
							options: {
								where: { label: 'Where it works', text: 'On phones and tablets, on Windows and on the Mac. Each browser sends only the types it allows – Chrome e.g. pictures, videos, sound, PDFs and plain text, but no playlists; for those “Send …” stays disabled.' }
							},
							tip: 'After a longer export, the browser no longer counts your click: a message “… ready to send” then offers “Send”.'
						}
					}
				},
				offline: {
					title: 'Offline and updates',
					items: {
						offline: {
							title: 'Without internet',
							text: 'After the first visit, in-browser and its tools also start without an internet connection – installed or not. Your files are on the device anyway. Only syncing between devices needs a network.'
						},
						updates: {
							title: 'New versions',
							text: 'A new version is announced with “A new version is available.” – “Reload” applies it, “Later” keeps working with the current one. It is never applied without asking, so a running recording or unsaved input is safe.'
						}
					}
				},
				browsers: {
					title: 'Browsers',
					items: {
						supported: {
							title: 'Supported browsers',
							text: 'The latest two versions of Chrome, Edge, Firefox and Samsung Internet, and the latest two major versions of Safari – on computers, phones and tablets. On iPhone and iPad all browsers use Safari’s engine.',
							tip: 'Keep your browser up to date. In an older one, single functions may be missing; the tools then say so.'
						},
						differences: {
							title: 'What differs',
							text: 'Some functions need what not every browser has. The tools hide what yours lacks or explain it.',
							options: {
								folder: { label: 'Folder on your computer', text: 'Only Chrome and Edge on a computer.' },
								screen: { label: 'Screen recording', text: 'Only on a computer; system audio and installing not in Firefox.' },
								sync: { label: 'Sync between devices', text: 'All supported browsers; on phones only while the page is in front.' }
							}
						},
						language: {
							title: 'Language',
							text: 'in-browser follows the language of your browser: German or English, otherwise English.'
						}
					}
				},
				privacy: {
					title: 'Privacy',
					items: {
						nothing: {
							title: 'No account, no tracking',
							text: 'There is no account, no cookies, no analytics and no ads. The website only delivers the program; everything else happens on your device.',
							link: { href: '/data-protection', label: 'Who sees what' }
						},
						encrypted: {
							title: 'Encrypted folders',
							text: 'Files opens encrypted folders of gocryptfs and Cryptomator – and makes new ones – right in the browser: nothing decrypted is stored, and they open on a computer with those programs, too.',
							link: { href: '/help/connected#encrypted', label: 'Encrypted folders' }
						},
						open: {
							title: 'Open source',
							text: 'The source code of in-browser is public under the MIT license – anyone can check what it does.'
						}
					}
				}
			} satisfies HelpContent
		}
	}
};

export default help;
