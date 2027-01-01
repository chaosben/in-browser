import brand from '@in-browser/brand/i18n/en.js';
import help from './help.en.js';

// English texts. This file defines the structure; `de.ts` must have the same keys.

const en = {
	brand: {
		claim: 'tools that run entirely in your browser',
		description:
			'Free tools that run entirely in your browser: no uploads, no account – your files stay on your device.'
	},

	home: {
		title: 'Tools that run entirely in your browser',
		tagline: 'No uploads, no account – your files stay on your device.',
		searchLabel: 'Search tools',
		searchPlaceholder: 'Search tools …',
		noMatch: (query: string) => `No tool matches “${query}”.`,
		recent: 'Recently used',
		principlesHeading: 'Why in-browser?'
	},

	/** Sections of the launcher; a tool appears in its main category, the others only help the search */
	categories: {
		media: 'Media',
		writing: 'Writing',
		drawing: 'Drawing',
		organize: 'Organize',
		special: 'Special editors'
	},

	/** Short points of the bar below the tools: keyword in bold, then a few words */
	principles: {
		local: { title: 'No uploads', text: 'your files stay on your device' },
		account: { title: 'No account', text: 'open the page and get started' },
		tracking: { title: 'No tracking', text: 'no cookies, no ads' },
		devices: { title: 'Sync without a cloud', text: 'from device to device' },
		offline: { title: 'Installable & offline', text: 'works without internet, too' },
		encrypted: { title: 'Encrypted folders', text: 'gocryptfs and Cryptomator, unlocked right in the browser' },
		openSource: { title: 'Open source', text: 'GNU GPL version 3', link: 'Source code on GitHub' }
	},

	footer: {
		openSource: 'Open source on GitHub',
		/** Third-party software the site ships, with its licenses */
		licenses: 'Licenses',
		privacy: 'Privacy'
	},

	/** What a tool needs and this browser lacks: badge legend and the hidden text at the tool name */
	requires: {
		displayCapture: { legend: 'Works on a computer only', label: '(computer only)' }
	},

	/** `summary`: one line on the launcher; `keywords`: synonyms for the search (not shown) */
	tools: {
		screenCapture: {
			name: brand.tools['screen-capture'],
			summary: 'Record your screen, edit it and export it as video or GIF',
			keywords: 'record, recorder, screen recorder, screencast, video, webcam, microphone, gif, mp4, webm, tutorial, screenshot, annotate, mark up'
		},
		files: {
			name: brand.tools['files'],
			summary: 'Manage, sync and encrypt your files',
			keywords: 'file manager, explorer, folder, sync, upload, download, zip, preview, devices, encrypted folder, encryption, password, gocryptfs, cryptomator, vault'
		},
		textEditor: {
			name: brand.tools['text-editor'],
			summary: 'Edit Markdown, JSON, YAML and code with syntax highlighting',
			keywords: 'text, editor, notepad, markdown, json, yaml, csv, html, css, javascript, code, txt'
		},
		pdfEditor: {
			name: brand.tools['pdf-editor'],
			summary: 'Write on and annotate PDFs, fill in forms, organize pages',
			keywords: 'pdf, annotate, comment, highlight, stamp, print, form, fill, merge, split, pages, rotate, sign, acrobat, viewer, handwriting, notebook, stylus, pen, sketch, draw'
		},
		fonts: {
			name: brand.tools['fonts'],
			summary: 'Add your own fonts for every tool, or install free ones',
			keywords: 'font, fonts, typeface, ttf, otf, install, google fonts, fontsource, typography'
		},
		start: {
			name: brand.tools['start'],
			summary: 'Your start page with links, searches, news feeds, weather and recent documents',
			keywords: 'start page, home page, dashboard, new tab, widgets, links, bookmarks, rss, atom, feeds, news, notes, search, weather'
		},
		mediaPlayer: {
			name: brand.tools['media-player'],
			summary: 'Pictures, videos and music of a folder or playlist – a slideshow in full screen, steered from your phone',
			keywords: 'media player, video, music, audio, pictures, photos, slideshow, playlist, m3u, m3u8, mp3, mp4, remote control, full screen'
		},
		'jwl-files': {
			name: brand.tools['jwl-files'],
			summary: 'Merge, tidy up and edit JW Library backups and playlists',
			keywords: 'jw library, jwlibrary, jwlplaylist, backup, merge, notes, highlights, bookmarks, tags, playlist, jwl files'
		}
	},

	/** The privacy page (`/data-protection`): who sees what, from the short version to the details (`#lib/third-parties.ts`) */
	privacy: {
		title: 'Privacy',
		summary: 'in-browser uploads nothing of yours. Your files and what you type stay on your devices – no account, no cookies, no tracking, no ads.',
		who: {
			title: 'Who sees your IP address',
			intro: 'Every server a browser reaches sees the IP address it comes from – that can’t be avoided. These are the only ones in-browser reaches by itself. None of them gets your files or what you type.',
			columns: { who: 'Who', when: 'When', sees: 'What it sees' }
		},
		parties: {
			hosting: {
				who: 'Cloudflare, which hosts the website',
				when: 'When you open a page and when in-browser looks for an update; a hub looks once an hour.',
				sees: 'IP address, the page asked for and the browser – as with any website.'
			},
			meeting: {
				who: 'The meeting point of your devices, run by Cloudflare as part of the website',
				when: 'While your devices sync, and while someone has open what you share: every device keeps a connection to it. Not when you chose a hub as the meeting point – then they meet there.',
				sees: 'IP address, time, the amount of data and a room number made from a key only your devices have. What passes through is encrypted from device to device – it can’t read files, file names or device names, and it stores nothing.'
			},
			fonts: {
				who: 'Fontsource and jsDelivr',
				when: 'Only when you search the catalog of free fonts in Fonts.',
				sees: 'IP address and which fonts you load; what you search for stays on your device.'
			},
			weather: {
				who: 'Open-Meteo',
				when: 'Only with a weather widget on your Start Page – asked by your hub if you have one, else by your browser.',
				sees: 'IP address and the place, rounded to about 1 km; while you search a place, what you type.'
			},
			yours: {
				who: 'Servers you enter yourself',
				when: 'Connected storage, a hub you chose as the meeting point of your devices (your own or a friend’s), feeds of the Start Page and their pictures, links and searches you open.',
				sees: 'What you exchange with them – their own rules apply.'
			},
			devices: {
				who: 'Your devices and your guests',
				when: 'While your devices sync, and when someone opens what you share.',
				sees: 'What you sync or share with them – not each other’s IP address: they meet at the meeting point.'
			}
		},
		hosts: 'Addresses',
		details: {
			title: 'In detail',
			items: {
				storage: {
					title: 'Stored in your browser',
					text: 'Files, documents and settings lie in your browser’s storage on your device. There is no account and no cookie. Deleting the site data in your browser removes them.'
				},
				sync: {
					title: 'Syncing',
					text: 'Your devices meet at a meeting point that Cloudflare runs as part of the website. Files travel through it encrypted from device to device: it passes the encrypted data on, can’t read it and stores nothing. It counts the amount of data per room and per internet address to stay within a daily limit. If you choose a hub as the meeting point, your devices and your guests meet there instead and nothing between them passes Cloudflare; the website itself still comes from there. A friend’s hub sees what the meeting point sees – addresses, times and amounts, never contents.',
					link: { href: '/help/sync#privacy', label: 'Sync and privacy' }
				},
				hub: {
					title: 'Hub',
					text: 'A hub runs on your own computer. It loads its updates from the in-browser website, reaches the same meeting point as your browsers – or is the meeting point, if you set it up so – and fetches feeds and weather for your devices.',
					link: { href: '/help/hub', label: 'Hub' }
				},
				tracking: {
					title: 'No tracking',
					text: 'No analytics, no ads, no scripts of other websites: the website lets only its own scripts run.'
				},
				open: {
					title: 'Open source',
					text: 'The source code is public – anyone can check what this page says.'
				}
			}
		}
	},

	error: {
		notFound: 'This page does not exist.',
		other: 'Something went wrong.',
		back: 'Back to all tools'
	},

	/** Help pages of the whole suite (`/help/…`) */
	help
};

export default en;
