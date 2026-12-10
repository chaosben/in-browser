// Hilfetexte des Medienplayers (Struktur aus `help.en.ts`).

import type en from './help.en.js';

const help: typeof en = {
	start: {
		title: 'Öffnen',
		items: {
			what: {
				title: 'Wofür der Medienplayer da ist',
				text: 'Er spielt die Bilder, Videos und Musik deiner Dateien ab: einen ganzen Ordner, eine Playlist oder eine einzelne Datei. Bilder laufen als Diashow, Videos und Musik nacheinander. Alles bleibt in diesem Browser – hochgeladen wird nichts. Die Übersicht listet, was du zuletzt abgespielt hast; „Ordner öffnen …“ spielt einen Ordner, „Datei öffnen …“ ein Bild, Video, Musikstück oder eine Playlist, „Neue Playlist …“ legt eine leere Playlist zum Füllen an.',
				options: {
					folder: { label: 'Ein Ordner', text: 'Alles darin, was sich abspielen lässt, nach Namen sortiert („2“ vor „10“); Ordner darin bleiben außen vor. Dateien, die später dazukommen, reihen sich von selbst ein.' },
					file: { label: 'Eine einzelne Datei', text: 'Sie spielt zuerst; „Weiter“ und „Zurück“ gehen dann durch die übrigen Medien ihres Ordners.' },
					playlist: { label: 'Eine Playlist', text: 'Die Einträge in der Reihenfolge, die die Playlist nennt (unten).' }
				}
			},
			files: {
				title: 'Aus „Dateien“',
				text: 'In „Dateien“ öffnet ein Doppelklick auf ein Video, ein Musikstück oder eine Playlist sie hier. Bilder behalten dort ihre Vorschau; um sie hier abzuspielen, wähle in ihrem Menü „Mit Medienplayer öffnen“.'
			},
			formats: {
				title: 'Was abgespielt wird',
				text: 'Bilder (JPEG, PNG, WebP, GIF, AVIF, SVG …), Videos und Musik in den Formaten, die dein Browser abspielt – MP4, WebM, MP3, M4A, Ogg, Opus, FLAC und WAV fast überall. Eine Datei, die der Browser nicht abspielen kann, zeigt einen Satz im Bild, und nach 3 Sekunden kommt der nächste Eintrag. Ein Video aus einem Ordner auf einem anderen Gerät spielt schon, während es lädt: Geholt wird nur der Teil, den du ansiehst.'
			}
		}
	},
	play: {
		title: 'Abspielen',
		items: {
			controls: {
				title: 'Die Bedienleiste',
				text: 'Unter dem Bild: die Positionsleiste (klicken oder ziehen, um zu springen), die Zeit, „Zufällige Reihenfolge“, „Wiederholen“, „Zurück“, Abspielen oder Pause, „Weiter“, die Lautstärke und „Vollbild“. Der Tab „Wiedergabe“ hat dieselben Befehle. „Zurück“ springt an den Anfang eines Videos oder Musikstücks, wenn mehr als 3 Sekunden davon gelaufen sind, sonst zum Eintrag davor. Der Seitenbereich „Playlist“ listet die Einträge – auch die eines Ordners –; ein Doppelklick spielt einen (auf dem Touchscreen ein Tippen), das Feld darüber findet Einträge nach Namen.',
				keys: [['Leertaste'], ['←'], ['→'], ['Bild↑'], ['Bild↓'], ['F']]
			},
			order: {
				title: 'Zufall und Wiederholen',
				text: '„Zufällige Reihenfolge“ spielt die Einträge in zufälliger Folge, jeden einmal. „Wiederholen“ wählt, was am Ende passiert:',
				options: {
					off: { label: '„Aus“ (Standard)', text: 'Mit dem letzten Eintrag ist Schluss.' },
					all: { label: '„Alle“', text: 'Nach dem letzten Eintrag kommt wieder der erste.' },
					one: { label: '„Dieses“', text: 'Der aktuelle Eintrag beginnt immer wieder von vorn – ein Bild bleibt stehen.' }
				}
			},
			seconds: {
				title: 'Bilddauer',
				text: '„Bilddauer“ im Tab „Wiedergabe“ legt fest, wie lange jedes Bild stehen bleibt: standardmäßig 5 Sekunden, von 1 bis 600. Eine Playlist kann einem Bild eine eigene Dauer geben. Videos und Musik laufen immer bis zu ihrem Ende. Die Einstellung gilt für dieses Gerät.'
			},
			background: {
				title: 'Musik im Hintergrund und auf dem Sperrbildschirm',
				text: 'Die Wiedergabe endet, wenn du die Seite verlässt – wechselst du im selben Tab zu einem anderen Tool oder zur Übersicht, hört sie auf. Wo der Browser es erlaubt, steht, was läuft, auf dem Sperrbildschirm eines Handys, und die Medientasten einer Tastatur funktionieren: Abspielen, Pause, Zurück und Weiter.',
				tip: 'Für Musik, während du in anderen Tools arbeitest, lass den Medienplayer in einem eigenen Tab offen und arbeite in einem anderen.'
			}
		}
	},
	playlists: {
		title: 'Playlists',
		items: {
			format: {
				title: 'Das Format',
				text: 'Eine Playlist ist eine Textdatei .m3u8 (oder .m3u) – eine Zeile pro Eintrag, mit seinem Ort relativ zur Playlist („Urlaub/strand.jpg“, „../Musik/lied.mp3“). Viele Player lesen sie. Zeilen, die er nicht versteht – Webadressen, Notizen anderer Player –, bleiben unverändert in der Datei und werden beim Abspielen übersprungen; Einträge außerhalb deiner Dateien stehen blass im Bereich „Playlist“, spielen aber nicht.'
			},
			make: {
				title: 'Eine Playlist anlegen und ändern',
				text: '„Neue Playlist …“ fragt, wo sie liegen soll. Der Tab „Playlist“ ändert die Liste, die gerade läuft: „Dateien hinzufügen …“ setzt Bilder, Videos oder Musik hinter den ausgewählten Eintrag (sonst ans Ende), „Aus der Playlist entfernen“ (Entf) nimmt die ausgewählten Einträge heraus – die Dateien selbst bleiben –, und „Nach oben“ und „Nach unten“ ändern die Reihenfolge. Ausgewählt wird im Bereich „Playlist“: ein Klick, Strg+Klick und Umschalt+Klick für mehrere, Strg+A alle; auf einem Touchscreen startet langes Drücken die Auswahl. Jede Änderung lässt sich rückgängig machen (Strg+Z, Strg+Y). Eine Playlist-Datei speichert jede Änderung von selbst; ist ein Ordner oder eine einzelne Datei offen, gelten die Änderungen nur für diese Wiedergabe – geschrieben wird nichts, und „Als Playlist speichern …“ behält die Liste.',
				keys: [['Entf'], ['Strg', 'A'], ['Strg', 'Z'], ['Strg', 'Y']]
			},
			save: {
				title: '„Als Playlist speichern …“',
				text: 'Im Tab „Datei“: behält, was gerade läuft – auch einen Ordner – als neue Playlist in der gezeigten Reihenfolge. Danach kannst du sie nach Belieben ändern, ohne den Ordner anzufassen.'
			}
		}
	},
	fullscreen: {
		title: 'Vollbild und Vorführen',
		items: {
			show: {
				title: 'Vollbild',
				text: '„Vollbild“ (F oder ein Doppelklick auf das Bild) zeigt nur das Bild oder Video, auf Schwarz und so groß, wie es passt, ohne etwas abzuschneiden. Bedienleiste und Mauszeiger verschwinden nach 2 Sekunden ohne Bewegung und kommen mit der Maus, einem Tippen oder einer Taste zurück. Bilder blenden in einer halben Sekunde ineinander über (nicht, wenn dein System weniger Bewegung wünscht). Der Bildschirm bleibt an, solange es läuft. Esc beendet das Vollbild.',
				keys: [['Leertaste'], ['←'], ['→'], ['Bild↑'], ['Bild↓'], ['Esc']]
			},
			touch: {
				title: 'Auf Handy oder Tablet',
				text: 'Im Vollbild geht ein Tippen auf das linke Drittel zurück, auf das rechte weiter, in der Mitte erscheint die Bedienleiste.'
			},
			counter: {
				title: 'Position',
				text: '„Position im Vollbild“ im Tab „Ansicht“ zeigt leise „3 / 12“ in einer Ecke, damit du weißt, wo du bist. Gilt für dieses Gerät.'
			},
			present: {
				title: 'Eine Diashow für einen Vortrag',
				text: 'Leg deine Bilder und Videos in der Reihenfolge, die du brauchst, in eine Playlist, öffne sie und wähle „Vollbild“. Die meisten Präsentations-Clicker senden Bild↑ und Bild↓ und funktionieren so, wie sie sind. Für Folien mit Text, Schritten und Notizen nimm den PDF Editor.',
				tip: 'Stell die „Bilddauer“ hoch (z. B. 600 Sekunden) und pausiere, dann bleibt jedes Bild, bis du weitergehst.',
				link: { href: '/help/pdf-editor#present', label: 'Ein PDF präsentieren' }
			},
			tv: {
				title: 'Auf einem Fernseher',
				text: 'Schließ den Rechner wie einen zweiten Bildschirm an Fernseher oder Beamer an und zieh das Fenster dorthin. In Chrome und Edge zeigt „Streamen …“ im Menü des Browsers den Tab auf einem Fernseher mit Chromecast; wähle dann „Vollbild“.'
			}
		}
	},
	remote: {
		title: 'Fernsteuerung',
		items: {
			how: {
				title: 'Vom Handy aus steuern',
				text: 'Während der Medienplayer abspielt, bekommen deine anderen Geräte – und ein Gast einer Freigabe mit dem Ordner – in jedem in-browser-Tool die Nachricht „… spielt … ab“ mit „Fernsteuern“. Das öffnet die Fernsteuerung: das aktuelle Bild groß, das nächste klein, Video und Musik mit Name und Zeit, „Zurück“, Abspielen oder Pause, „Weiter“, die Positionsleiste, „Zufällige Reihenfolge“, „Wiederholen“, „Vollbild“ und die Liste der Einträge – ein Tippen spielt einen. Auf einem hochkant gehaltenen Handy ist sie eine Spalte; auf einem Tablet oder in einem breiten Fenster stehen die Bilder links und die Liste rechts. Solange die Fernsteuerung verbunden ist, steuert nur sie: Tasten und Klicks am Player warten, damit nichts, was dort aus Versehen gedrückt wird, die Vorführung ändert. „Fernsteuerung beenden“ geht nur – der Player spielt weiter und hört wieder auf seine eigenen Tasten.',
				link: { href: '/help/connected#share', label: 'Mit einem Gast teilen' }
			},
			copy: {
				title: 'Bilder auf der Fernsteuerung',
				text: 'Die Fernsteuerung zeigt ihre eigene Kopie der Bilder: Zwischen den Geräten geht nur, welcher Eintrag läuft, nie ein Bild. Ist der Ordner noch nicht auf dem Handy oder dort in einer anderen Fassung, sagt die Fernsteuerung „Noch nicht auf diesem Gerät“ und nach 15 Sekunden, was hilft. Einträge einer Playlist außerhalb ihres Ordners erscheinen nur mit Namen.',
				tip: 'Synchronisiere den Ordner vor dem Vortrag mit dem Handy (oder gib ihn dem Gast frei), damit die Bilder da sind.'
			},
			fullscreen: {
				title: 'Vollbild von der Fernsteuerung',
				text: 'Ein Browser geht erst nach einem Klick auf ihn selbst ins Vollbild. Deshalb zeigt „Vollbild“ auf der Fernsteuerung am Player einen großen Knopf „Vollbild“ – ein Tippen dort, und von da an steuert die Fernsteuerung.'
			},
			network: {
				title: 'Wenn keine Verbindung zustande kommt',
				text: 'Beide Geräte brauchen eine direkte Verbindung (oder deinen Hub dazwischen). Sagt die Fernsteuerung nach 20 Sekunden, dass der Player nicht antwortet, ist das Netz streng (Arbeit, Hotel): Starte den Hotspot des Handys und verbinde den Rechner damit, oder bring beide ins selbe WLAN.',
				link: { href: '/help/sync', label: 'Wie sich Geräte verbinden' }
			}
		}
	}
};

export default help;
