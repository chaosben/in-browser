import brand from '@in-browser/brand/i18n/de.js';
import help from './help.de.js';
import type { Messages } from './index.svelte.js';

const de: Messages = {
	brand: {
		claim: 'Werkzeuge, die komplett im Browser laufen',
		description:
			'Kostenlose Werkzeuge, die komplett im Browser laufen: keine Uploads, kein Konto – deine Dateien bleiben auf deinem Gerät.'
	},

	home: {
		title: 'Werkzeuge, die komplett im Browser laufen',
		tagline: 'Keine Uploads, kein Konto – deine Dateien bleiben auf deinem Gerät.',
		searchLabel: 'Tools suchen',
		searchPlaceholder: 'Tools suchen …',
		noMatch: (query) => `Kein Tool passt zu „${query}“.`,
		recent: 'Zuletzt benutzt',
		principlesHeading: 'Warum in-browser?'
	},

	categories: {
		media: 'Medien',
		writing: 'Schreiben',
		drawing: 'Zeichnen',
		organize: 'Organisieren',
		special: 'Spezial-Editoren'
	},

	principles: {
		local: { title: 'Keine Uploads', text: 'deine Dateien bleiben auf deinem Gerät' },
		account: { title: 'Kein Konto', text: 'Seite öffnen und loslegen' },
		tracking: { title: 'Kein Tracking', text: 'keine Cookies, keine Werbung' },
		devices: { title: 'Sync ohne Cloud', text: 'von Gerät zu Gerät' },
		offline: { title: 'Installierbar & offline', text: 'läuft auch ohne Internet' },
		encrypted: { title: 'Verschlüsselte Ordner', text: 'gocryptfs und Cryptomator, direkt im Browser entsperrt' },
		openSource: { title: 'Open Source', text: 'GNU GPL Version 3', link: 'Quellcode auf GitHub' }
	},

	footer: {
		openSource: 'Open Source auf GitHub',
		licenses: 'Lizenzen',
		privacy: 'Datenschutz'
	},

	requires: {
		displayCapture: { legend: 'Läuft nur am Computer', label: '(nur am Computer)' }
	},

	tools: {
		screenCapture: {
			name: brand.tools['screen-capture'],
			summary: 'Bildschirm aufnehmen, bearbeiten und als Video oder GIF exportieren',
			keywords: 'screen capture, aufnehmen, aufzeichnen, bildschirmaufnahme, bildschirmvideo, video, webcam, mikrofon, schneiden, anleitung, screenshot, bildschirmfoto, markieren'
		},
		files: {
			name: brand.tools['files'],
			summary: 'Deine Dateien verwalten, synchronisieren und verschlüsseln',
			keywords: 'files, dateimanager, explorer, ordner, abgleich, synchronisieren, hochladen, herunterladen, vorschau, geräte, verschlüsselter ordner, verschlüsselung, passwort, gocryptfs, cryptomator, tresor'
		},
		textEditor: {
			name: brand.tools['text-editor'],
			summary: 'Markdown, JSON, YAML und Code mit Syntax-Hervorhebung bearbeiten',
			keywords: 'text editor, textdatei, notizblock, markdown, json, yaml, csv, code, quelltext'
		},
		pdfEditor: {
			name: brand.tools['pdf-editor'],
			summary: 'PDFs beschreiben und kommentieren, Formulare ausfüllen, Seiten ordnen',
			keywords: 'pdf editor, pdf, kommentieren, markieren, hervorheben, stempel, drucken, formular, ausfüllen, zusammenführen, teilen, seiten, drehen, acrobat, betrachter, handschrift, notizbuch, stift, eingabestift, skizzieren, zeichnen'
		},
		fonts: {
			name: brand.tools['fonts'],
			summary: 'Eigene Schriften für jedes Tool hinzufügen oder freie installieren',
			keywords: 'fonts, schrift, schriften, schriftart, ttf, otf, installieren, google fonts, fontsource, typografie'
		},
		start: {
			name: brand.tools['start'],
			summary: 'Deine Startseite mit Links, Suchen, Nachrichten-Feeds, Wetter und letzten Dokumenten',
			keywords: 'start page, startseite, homepage, dashboard, neuer tab, widgets, links, lesezeichen, rss, atom, feeds, nachrichten, notizen, suche, wetter'
		},
		mediaPlayer: {
			name: brand.tools['media-player'],
			summary: 'Bilder, Videos und Musik eines Ordners oder einer Playlist – als Diashow im Vollbild, gesteuert vom Handy',
			keywords: 'medienplayer, media player, video, musik, audio, bilder, fotos, diashow, playlist, wiedergabeliste, m3u, m3u8, mp3, mp4, fernbedienung, vollbild'
		},
		'jwl-files': {
			name: brand.tools['jwl-files'],
			summary: 'Sicherungen und Playlists von JW Library zusammenführen, aufräumen und bearbeiten',
			keywords: 'jw library, jwlibrary, jwlplaylist, sicherung, backup, zusammenführen, notizen, markierungen, lesezeichen, tags, playlist, jwl files, jwl-dateien'
		}
	},

	privacy: {
		title: 'Datenschutz',
		summary: 'in-browser lädt nichts von dir hoch. Deine Dateien und Eingaben bleiben auf deinen Geräten – kein Konto, keine Cookies, kein Tracking, keine Werbung.',
		who: {
			title: 'Wer deine IP-Adresse sieht',
			intro: 'Jeder Server, den ein Browser erreicht, sieht die IP-Adresse, von der er kommt – das lässt sich nicht vermeiden. Dies sind die einzigen, die in-browser von sich aus erreicht. Keiner davon bekommt deine Dateien oder Eingaben.',
			columns: { who: 'Wer', when: 'Wann', sees: 'Was er sieht' }
		},
		parties: {
			hosting: {
				who: 'Cloudflare, das die Website ausliefert',
				when: 'Wenn du eine Seite öffnest und wenn in-browser nach einem Update sieht; ein Hub sieht einmal pro Stunde nach.',
				sees: 'IP-Adresse, die angefragte Seite und den Browser – wie bei jeder Website.'
			},
			meeting: {
				who: 'Der Treffpunkt deiner Geräte, von Cloudflare als Teil der Website betrieben',
				when: 'Während deine Geräte synchronisieren und solange jemand geöffnet hat, was du freigibst: Jedes Gerät hält eine Verbindung dorthin. Nicht, wenn du einen Hub als Treffpunkt gewählt hast – dann treffen sie sich dort.',
				sees: 'IP-Adresse, Zeitpunkt, die Datenmenge und eine Raumnummer aus einem Schlüssel, den nur deine Geräte haben. Was hindurchgeht, ist von Gerät zu Gerät verschlüsselt – er kann weder Dateien noch Datei- oder Gerätenamen lesen und speichert nichts.'
			},
			fonts: {
				who: 'Fontsource und jsDelivr',
				when: 'Nur wenn du in Schriften den Katalog freier Schriften durchsuchst.',
				sees: 'IP-Adresse und welche Schriften du lädst; wonach du suchst, bleibt auf deinem Gerät.'
			},
			weather: {
				who: 'Open-Meteo',
				when: 'Nur mit einem Wetter-Widget auf deiner Startseite – gefragt von deinem Hub, wenn du einen hast, sonst von deinem Browser.',
				sees: 'IP-Adresse und den Ort, auf etwa 1 km gerundet; während du einen Ort suchst, was du eintippst.'
			},
			yours: {
				who: 'Server, die du selbst einträgst',
				when: 'Verbundene Speicher, ein Hub, den du als Treffpunkt deiner Geräte gewählt hast (dein eigener oder der eines Freundes), Feeds der Startseite und ihre Bilder, Links und Suchen, die du öffnest.',
				sees: 'Was du mit ihnen austauschst – es gelten ihre eigenen Regeln.'
			},
			devices: {
				who: 'Deine Geräte und deine Gäste',
				when: 'Während deine Geräte synchronisieren und wenn jemand öffnet, was du freigibst.',
				sees: 'Was du mit ihnen synchronisierst oder teilst – nicht gegenseitig die IP-Adresse: Sie treffen sich am Treffpunkt.'
			}
		},
		hosts: 'Adressen',
		details: {
			title: 'Im Detail',
			items: {
				storage: {
					title: 'Gespeichert in deinem Browser',
					text: 'Dateien, Dokumente und Einstellungen liegen im Speicher deines Browsers auf deinem Gerät. Es gibt kein Konto und kein Cookie. Löschst du die Website-Daten in deinem Browser, sind sie weg.'
				},
				sync: {
					title: 'Synchronisieren',
					text: 'Deine Geräte treffen sich an einem Treffpunkt, den Cloudflare als Teil der Website betreibt. Dateien gehen von Gerät zu Gerät verschlüsselt hindurch: Er reicht die verschlüsselten Daten weiter, kann sie nicht lesen und speichert nichts. Er zählt die Datenmenge je Raum und je Internetadresse, um in einer Tagesgrenze zu bleiben. Wählst du einen Hub als Treffpunkt, treffen sich deine Geräte und deine Gäste stattdessen dort, und nichts zwischen ihnen geht über Cloudflare; die Website selbst kommt weiterhin von dort. Der Hub eines Freundes sieht, was der Treffpunkt sieht – Adressen, Zeiten und Mengen, nie Inhalte.',
					link: { href: '/help/sync#privacy', label: 'Sync und Datenschutz' }
				},
				hub: {
					title: 'Hub',
					text: 'Ein Hub läuft auf deinem eigenen Rechner. Er lädt seine Updates von der Website von in-browser, erreicht denselben Treffpunkt wie deine Browser – oder ist selbst der Treffpunkt, wenn du ihn so einrichtest – und holt Feeds und Wetter für deine Geräte.',
					link: { href: '/help/hub', label: 'Hub' }
				},
				tracking: {
					title: 'Kein Tracking',
					text: 'Keine Analyse, keine Werbung, keine Skripte anderer Websites: Die Website lässt nur ihre eigenen Skripte laufen.'
				},
				open: {
					title: 'Open Source',
					text: 'Der Quellcode ist öffentlich – jeder kann prüfen, was auf dieser Seite steht.'
				}
			}
		}
	},

	error: {
		notFound: 'Diese Seite gibt es nicht.',
		other: 'Etwas ist schiefgelaufen.',
		back: 'Zu allen Tools'
	},

	help
};

export default de;
