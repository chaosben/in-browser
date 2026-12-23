import type enHelp from './help.en.js';

const help: typeof enHelp = {
	start: {
		title: 'Deine Startseite',
		items: {
			what: {
				title: 'Wofür die Startseite da ist',
				text: 'Die Startseite sammelt, was du zuerst sehen willst: deine Links, deine Lieblings-Tools der Suite, Suchen, Nachrichten-Feeds, das Wetter, die zuletzt geöffneten Dokumente, einen Ordner deiner Dateien, Bilder, Videos oder Musik, eine Notiz und den Zustand deiner Geräte. Jedes davon ist ein Widget. Widgets, ihre Plätze und deine Seiten liegen bei deinen Dateien in einem versteckten Ordner, deine anderen Geräte zeigen also dieselbe Startseite (siehe die Hilfe zum Synchronisieren). Nur „Zuletzt geöffnet“ zeigt, was auf dem Gerät geöffnet wurde, an dem du gerade bist.',
				link: { href: '/help/sync', label: 'Zwischen Geräten synchronisieren' }
			},
			home: {
				title: 'Als Startseite deines Browsers',
				text: 'Öffne die Startseite, kopiere ihre Adresse aus der Adressleiste und trage sie in den Einstellungen deines Browsers ein: in Chrome und Edge unter „Beim Start“ → „Bestimmte Seite öffnen“ (und für die Startseiten-Schaltfläche unter „Darstellung“), in Firefox unter „Startseite“ → „Startseite und neue Fenster“ → „Benutzerdefinierte Adressen“, in Safari unter „Allgemein“ → „Homepage“. Ein neuer Tab behält die Seite des Browsers – die dürfen nur Erweiterungen ändern. Jede Seite deiner Startseite hat ihre eigene Adresse: Öffne erst die Seite, dann kopiere die Adresse. Ohne sie öffnet die Startseite die Standardseite dieses Geräts (siehe „Seiten“). Das Menüband ist hier eingeklappt, damit die Widgets den Platz bekommen; ein Klick auf einen Tab öffnet seine Befehle, der Pfeil rechts hält es offen – auf diesem Gerät, nur für die Startseite.'
			}
		}
	},
	layout: {
		title: 'Widgets anordnen',
		items: {
			add: {
				title: 'Widgets hinzufügen',
				text: '„Widget hinzufügen“ (Tab „Start“) bietet jede Art an. Ein neues Widget kommt unter die anderen, ein Drittel der Seite breit, dorthin, wo am meisten Platz ist; Links, Tools, Suchen, Feeds, das Wetter, ein Ordner und Medien öffnen gleich ihre Einstellungen. Eine neue Notiz bekommt sofort ihre Datei.'
			},
			select: {
				title: 'Auswählen',
				text: 'Ein Klick auf den Kopf eines Widgets wählt es aus: Der Tab „Widget“ zeigt seine Befehle, dieselben wie sein Menü (Rechtsklick, langes Drücken oder ⋯). Ein Klick auf Links oder Text im Widget ändert die Auswahl nicht. Ein zweiter Klick auf den Kopf, ein Klick auf die freie Fläche oder Esc heben sie auf.',
				keys: [['Esc']]
			},
			move: {
				title: 'Verschieben',
				text: 'Jedes Widget hat seinen Platz in einem Raster; nichts überlappt, und alles rückt so weit nach oben, wie es geht – es bleiben keine Lücken. Mit der Maus ziehst du ein Widget an seinem Kopf: Es wandert Zelle für Zelle mit, und die anderen machen sofort Platz – was du beim Loslassen siehst, bleibt so. Nach oben gezogen, kommt ein Widget an einem anderen vorbei, sobald seine Oberkante dessen Mitte überquert, nach unten gezogen, sobald seine Unterkante es tut – so kommt es auch ganz nach oben; in freie Fläche gezogen, rückt es unter das letzte Widget dort. Am oberen und unteren Rand scrollt die Seite mit. Ohne Maus: „Nach oben“ und „Nach unten“ ziehen am Widget darüber oder darunter vorbei, „Nach links“ und „Nach rechts“ setzen es um ein Zwölftel der Seite weiter, „Auf Seite verschieben“ auf eine andere Seite.',
				keys: [['Alt', '↑'], ['Alt', '↓'], ['Alt', '←'], ['Alt', '→']]
			},
			size: {
				title: 'Breite und Höhe',
				text: 'Mit der Maus ziehst du an der Ecke unten rechts: Die Breite ändert sich beim Ziehen in Zwölfteln der Seite, die Höhe in feinen Schritten von 8 Pixeln, und was im Weg ist, rückt nach unten. Passt der Inhalt nicht hinein, scrollt er im Widget. Im Tab „Widget“ oder im Menü: „Breite“ („Ein Viertel“, „Ein Drittel“, „Die Hälfte“, „Zwei Drittel“, „Drei Viertel“, „Ganze Breite“) und „Höhe“.',
				options: {
					fit: { label: '„An Inhalt anpassen“', text: 'Misst, was das Widget gerade zeigt, und macht es genau so hoch. Inhalt, der später wächst (neue Feed-Einträge), scrollt.' },
					steps: { label: '„Klein“, „Mittel“, „Groß“, „Sehr groß“', text: 'Feste Höhen, auf jedem Gerät gleich – für Widgets nebeneinander, die auf einer Linie enden sollen.' }
				},
				tip: 'Gib Listen, die wachsen (Feeds, ein Ordner), eine feste Höhe und lass sie scrollen; passe kurze Widgets (eine Suche, eine Notiz mit wenigen Zeilen) an ihren Inhalt an.'
			},
			phone: {
				title: 'Auf dem Handy',
				text: 'Auf dem Handy oder in einem schmalen Fenster liegen alle Widgets in einer Spalte, in der Lesereihenfolge der breiten Seite (von oben nach unten, von links nach rechts). Ziehen gibt es dort nicht: „Nach oben“ und „Nach unten“ ziehen am Nachbarn in dieser Reihenfolge vorbei, „Nach links“ und „Nach rechts“ sind aus, Breiten gelten nicht.'
			},
			pages: {
				title: 'Seiten',
				text: 'Eine Startseite kann mehrere Seiten haben, etwa „Nachrichten“ und „Arbeit“, jede mit eigenen Widgets und eigener Dichte. „Seiten“ (Tab „Start“) listet sie auf und hat „Standard auf diesem Gerät“, „Neue Seite“, „Seite umbenennen …“ und „Seite entfernen“; Entfernen nimmt ihre Widgets mit – „Rückgängig“ in der Meldung holt alles zurück. Die Standardseite trägt in der Liste das Haus. Bei mehr als einer Seite steht ihr Name in der Kopfzeile und in der Fußzeile, wo ein Klick die Liste ebenfalls öffnet.',
				tip: '„Standard auf diesem Gerät“ macht die gezeigte Seite zum Standard dieses Geräts: Mit ihr öffnet die Startseite – nur auf diesem Gerät, auch wenn sich mehrere Geräte ein Browserprofil teilen. Bis du eine wählst, ist die erste Seite der Standard; wird die Standardseite entfernt, wieder die erste. Nimm es für eine Arbeitsseite am Bürorechner und eine Nachrichtenseite zu Hause.',
				keys: [['Strg', 'Bild↑'], ['Strg', 'Bild↓']]
			},
			remove: {
				title: 'Entfernen',
				text: '„Entfernen“ (Tab „Widget“ oder das Menü) nimmt ein Widget sofort weg – „Rückgängig“ in der Meldung holt es an seinen Platz zurück.',
				keys: [['Entf']]
			}
		}
	},
	views: {
		title: 'Ansichten und Dichte',
		items: {
			views: {
				title: 'Wie ein Widget seinen Inhalt zeigt',
				text: '„Ansicht“ (Tab „Widget“ oder das Menü des Widgets) bietet an, was zum Widget passt: Links als Zeilen, in Spalten oder als Kacheln; Tools als Kacheln oder Zeilen; Feeds mit Text, nur als Titel (jeweils mit Uhrzeit von heute, sonst dem Tag), mit Bildern oder als Kacheln; zuletzt geöffnete Dokumente und einen Ordner als Liste oder Kacheln; den Zustand der Suite und das Wetter ausführlich oder kompakt; eine Suche mit einem Feld, einem Feld je Suche oder den Feldern nebeneinander; Medien mit Bild oder kompakt (nur Name und Bedienleiste). Jedes Widget behält seine eigene Ansicht, auf allen deinen Geräten.',
				options: {
					wrap: { label: '„Text umbrechen“', text: 'Unter den Ansichten, für Feeds, Links, Tools, zuletzt geöffnete Dokumente, einen Ordner und Medien (den Namen der Musik und die kompakte Ansicht). An: Titel und Namen stehen vollständig da, über so viele Zeilen wie nötig – das Widget scrollt mehr. Aus: Sie werden auf eine Zeile gekürzt (in manchen Ansichten zwei oder drei). Bei Feeds ist es von Anfang an eingeschaltet, bei den anderen aus. Der Text eines Feed-Eintrags bleibt in jedem Fall gekürzt.' }
				},
				tip: 'Schalte „Text umbrechen“ ein, wo dir das Ende eines Namens fehlt, vor allem auf Handy und Tablet, wo kein Mauszeiger den Rest zeigen kann.'
			},
			density: {
				title: 'Dichte',
				text: '„Dichte“ (Tab „Start“) legt für die ganze Seite fest, wie dicht ihre Widgets sind: den Innenabstand jedes Widgets, die Größe seiner Kopfzeile und die Zeilen darin. Jede Seite behält ihre eigene, auf allen deinen Geräten.',
				options: {
					compact: { label: '„Kompakt“', text: 'Niedrigere Zeilen, kleinere Symbole; Listen lassen zweite Zeilen weg, etwa den Ordner eines Dokuments oder die Quelle eines Feed-Eintrags. Wofür die Ansicht da ist, bleibt: Der Text eines Feeds wird auf eine Zeile gekürzt, nie weggelassen.' },
					normal: { label: '„Normal“ (Standard)', text: 'Zeilen mit ihren Details.' },
					roomy: { label: '„Großzügig“', text: 'Mehr Abstand und größere Symbole – leichter zu tippen und aus der Entfernung zu lesen.' }
				},
				tip: 'Kompakt für eine Seite voller Listen auf einem großen Bildschirm, großzügig für eine Seite mit wenigen Links, die du auf einem Tablet tippst.'
			}
		}
	},
	widgets: {
		title: 'Widgets',
		items: {
			links: {
				title: 'Links',
				text: 'Jeder Link hat ein Symbol und eine Farbe; er öffnet sich in einem neuen Tab. In den Einstellungen fügt „Link hinzufügen“ einen hinzu: einen Namen (ohne Namen steht der Host der Adresse da), die Adresse (nur Webadressen, https:// oder http://), die Farbe mit dem kleinen Farbfeld neben dem Symbol – das Farbfeld der Suite: deine Palette, zuletzt und in diesem Widget benutzte Farben oder jede beliebige Farbe – und mit einem Klick auf das Symbol eines aus den Symbolsätzen („Kein Symbol“ darüber nimmt es weg). Links haben Symbole statt Website-Icons: Die Startseite fragt nicht bei jedem Öffnen jede verlinkte Seite.'
			},
			tools: {
				title: 'Tools',
				text: 'Deine Lieblings-Tools der Suite, jedes mit Symbol und Namen; ein Klick öffnet das Tool in diesem Tab (ein Mittelklick in einem neuen). Ein neues Widget beginnt mit den Tools, die du auf diesem Gerät zuletzt benutzt hast. In den Einstellungen öffnet „Tool hinzufügen“ die Liste der Tools der Suite (die schon da sind, sind ausgegraut), der Pfeil schiebt eins nach oben, der Papierkorb nimmt es heraus.'
			},
			search: {
				title: 'Suche',
				text: 'Tippe einen Begriff und drücke Enter: Die Ergebnisse öffnen sich in einem neuen Tab, und das Feld wird für den nächsten geleert. Mit einem Feld wählen die Knöpfe darunter die Suche – ein Klick mit getipptem Begriff sucht sofort damit. Bevor du Enter drückst, verlässt nichts den Browser (keine Vorschläge beim Tippen). „Felder nebeneinander“ legt so viele Felder in eine Reihe, wie das Widget breit ist, und bricht den Rest um – praktisch für wenige Suchen in einem breiten Widget; für viele Suchen in einem schmalen braucht „Ein Feld“ am wenigsten Platz. In den Einstellungen öffnet „Suche hinzufügen“ eine Liste: Google, DuckDuckGo, Bing, Ecosia, Wikipedia (in der Sprache deines Browsers), YouTube, OpenStreetMap und GitHub (die schon da sind, sind ausgegraut) und darunter „Eigene Suche …“ für jede Seite mit einer Suche – mit Namen, Adresse, Farbe (das Farbfeld neben dem Symbol) und Symbol.',
				tip: 'Für eine eigene Suche: Suche auf der Seite nach „test“, kopiere die Adresse der Ergebnisse und setze %s an die Stelle von „test“ – zum Beispiel https://example.org/search?q=%s. Nur Adressen mit https:// oder http:// am Anfang gehen.'
			},
			weather: {
				title: 'Wetter',
				text: 'Das Wetter eines Orts: die Temperaturen von heute als Skala von der niedrigsten bis zur höchsten, die aktuelle hervorgehoben (Zahlen fallen weg, wo sie nicht passen), die nächsten 24 Stunden – je breiter das Widget, desto enger, von alle 8 Stunden bis stündlich – und die nächsten Tage, bis zu sieben, so viele, wie nebeneinander passen. Tippe in den Einstellungen einen Ort oder eine Postleitzahl, wähle „Suchen“ und dann den Ort; „Aktualisieren“ legt fest, wie oft die Vorhersage abgeholt wird (alle 30 Minuten, stündlich – der Standard –, alle 3 oder 6 Stunden); das gilt auf allen deinen Geräten, und zeigen zwei Widgets denselben Ort, zählt die kürzere Zeit. „Aktualisieren“ im Tab „Start“ holt sie sofort. Die ausführliche Ansicht zeigt auch den Wind, jetzt, in den nächsten Stunden und für jeden Tag (den stärksten des Tages): die Windstärke nach Beaufort (0 windstill bis 12 Orkan) und die Richtung, aus der er kommt; der Pfeil zeigt, wohin er weht. Die Geschwindigkeit in km/h steht in der Zeile für jetzt, bei den anderen, wenn du mit der Maus darauf zeigst. „In der ausführlichen Ansicht anzeigen“ in den Einstellungen legt fest, was außer dem Wetter von jetzt zu sehen ist: „Nächste Stunden“, „Nächste Tage“, „Wind“ und „Regenwahrscheinlichkeit“ (standardmäßig alle); die kompakte Ansicht zeigt nichts davon. Die Regenwahrscheinlichkeit oben gilt für die laufende Stunde, bei einem Tag ist es ihr höchster Wert. Temperaturen in °C.',
				link: { href: '/help/hub#jobs', label: 'Wer sie abholt' }
			},
			recent: {
				title: 'Zuletzt geöffnet',
				text: 'Die Dokumente, die du zuletzt in einem der Tools geöffnet hast, das neueste zuerst, mit ihrem Ordner und wann du sie geöffnet hast; ein Klick öffnet das Dokument in seinem Tool. Jedes Gerät führt seine eigene Liste – sie wandert nicht mit deinen Dateien. Dokumente, die du geöffnet hast, bevor es dieses Widget gab, stehen hinter den anderen, ohne Zeit.'
			},
			folder: {
				title: 'Ordner',
				text: 'Zeigt einen Ordner deiner Dateien – erst Ordner, dann Dateien. Ein Dokument öffnet sich in seinem Tool, ein Ordner oder eine Datei, die kein Tool öffnet, in Dateien. „In Dateien zeigen“ am Ende öffnet den ganzen Ordner. Den Ordner wählst du mit „Wählen …“ in den Einstellungen.'
			},
			media: {
				title: 'Medien',
				text: 'Spielt die Bilder, Videos und Musik eines Ordners, einer Playlist oder einer einzelnen Datei ab – „Ordner wählen …“ oder „Datei wählen …“ in den Einstellungen, dazu die „Bilddauer“ (standardmäßig 5 Sekunden). Nur Bilder laufen von selbst als Diashow, ohne Ton; Videos und Musik starten, wenn du auf Abspielen klickst. Am Ende beginnt die Liste von vorn („Wiederholen“), eine einzelne Datei immer wieder; „Zufällige Reihenfolge“ mischt sie. Ein Bild oder Video füllt das Widget; seine Bedienleiste erscheint über dem unteren Rand, wenn du die Maus darüber bewegst oder es antippst, und bleibt, solange es pausiert ist. Musik zeigt ihren Namen, darunter immer die Bedienleiste. Der Knopf rechts in der Bedienleiste zeigt es im Vollbild. Sein Menü hat „Im Medienplayer öffnen“ und „In Dateien zeigen“. Die Wiedergabe endet, wenn du die Startseite verlässt.',
				link: { href: '/help/media-player', label: 'Der Medienplayer' }
			},
			note: {
				title: 'Notiz',
				text: 'Eine Notiz ist eine Textdatei deiner Dateien – eine neue kommt in den Ordner „Notizen“ als „Notiz.md“, und der Texteditor öffnet sie auch („Mit Texteditor öffnen“ im Menü des Widgets; daneben „In Dateien zeigen“). Eine Markdown-Datei (.md) erscheint formatiert: Überschriften, Listen, Fett, Links (sie öffnen in einem neuen Tab); ein Klick in den Text öffnet ihn zum Tippen, Verlassen oder Esc zeigt ihn wieder formatiert. Eine reine Textdatei (.txt) ist immer das Feld. Was du tippst, wird kurz nach dem letzten Tastendruck gespeichert und wenn du das Feld verlässt; eine anderswo geänderte Notiz erscheint hier, sobald du nicht darin tippst. Solange die Datei im Texteditor offen ist, zeigt die Notiz sie nur an. In den Einstellungen zeigt „Datei wählen …“ eine andere Datei, „Neue Datei“ beginnt eine leere; wenn du das Widget entfernst, bleibt seine Datei. HTML im Text erscheint als Text, Bilder als ihre Beschreibung.',
				tip: 'Markdown für Notizen mit Gliederung (eine Aufgabenliste, Überschriften), reiner Text für einen Notizzettel. Eine Notiz einer früheren Version ist von selbst in eine Datei in „Notizen“ umgezogen.'
			},
			status: {
				title: 'Zustand der Suite',
				text: 'Wie viele deiner Geräte verbunden sind, der synchronisierte Ordner dieses Browsers mit einem Symbol für seinen Zustand (Wolke mit Haken: aktuell; drehende Pfeile: synchronisiert gerade; eine Warnung: er braucht dich), wie viel vom Speicher des Browsers deine Dateien belegen, was im Papierkorb liegt und wie viele Freigaben laufen. Ein Klick auf eine Zeile führt dorthin, wo es geändert wird.'
			}
		}
	},
	feeds: {
		title: 'Feeds',
		items: {
			add: {
				title: 'Feeds hinzufügen',
				text: 'Gib in den Einstellungen eines Feed-Widgets die Adresse eines RSS- oder Atom-Feeds ein (https://…) und wähle „Hinzufügen“. Er wird sofort probiert: Der Dialog nennt den Namen des Feeds und die Zahl seiner Einträge, oder warum er nicht gelesen werden kann. Ein Widget kann mehrere Feeds zeigen, gemischt und das Neueste zuerst; „Angezeigte Einträge“ legt fest, wie viele (5 bis 100, Standard 8). Ein Feed enthält oft nur seine neuesten 10 bis 50 Einträge; für mehr nimm mehrere Feeds in ein Widget.',
				options: {
					browser: { label: 'Von diesem Browser abgeholt', text: 'Manche Feed-Server lassen Webseiten ihre Feeds lesen – die gehen überall, ohne alles Weitere, solange die Startseite offen ist.' },
					hub: { label: 'Von deinem Hub abgeholt', text: 'Die meisten Server lassen Webseiten ihre Feeds nicht lesen (etwa vier von fünf). Die holt dein Hub ab, und die Einträge erreichen mit dem Sync alle deine Geräte – auch während kein Browser offen ist. Dieser Browser merkt sich, welche Server das sind, und versucht es dort erst nach 30 Tagen wieder (nach einem Tag, wenn er den Feed schon einmal lesen konnte) oder sofort, wenn du den Feed noch einmal hinzufügst.' },
					none: { label: 'Keins von beiden', text: 'Ohne Hub bleibt so ein Feed leer, und das Widget sagt es, mit einem Link zur Hilfe zum Hub.' }
				},
				tip: 'Sagt das Widget „Diesen Feed kann nur ein Hub abholen“, richte einen Hub auf einem Rechner ein, der immer läuft – er hält auch deine Dateien synchron, während deine Browser geschlossen sind.',
				link: { href: '/help/hub', label: 'Der Hub' }
			},
			refresh: {
				title: 'Wie oft Feeds abgeholt werden',
				text: '„Aktualisieren“ in den Einstellungen legt fest, wie oft die Feeds eines Widgets neu abgeholt werden; das gilt auf allen deinen Geräten. Zeigen zwei Widgets denselben Feed, zählt die kürzere Zeit. „Aktualisieren“ im Tab „Start“ holt alle Feeds sofort.',
				options: {
					quarter: { label: 'Alle 15 Minuten', text: 'Nachrichten, die sich stündlich ändern. Mehr Anfragen an den Feed-Server, mehr Verkehr für deinen Hub.' },
					half: { label: 'Alle 30 Minuten (Standard)', text: 'Die meisten Nachrichtenseiten und Blogs.' },
					rare: { label: 'Stündlich, alle 3 oder 12 Stunden, täglich', text: 'Blogs und Seiten, die ab und zu etwas veröffentlichen – die wenigsten Anfragen.' }
				},
				tip: 'Wähle die längste Zeit, die dir noch frisch genug ist: Feed-Server ändern sich nicht schneller, weil man sie öfter fragt.'
			},
			read: {
				title: 'Gelesene Einträge',
				text: 'Ein Klick auf einen Eintrag öffnet ihn in einem neuen Tab und zeigt ihn als gelesen – blasser, auch sein Bild, auf allen deinen Geräten. „Alle als gelesen markieren“ (Tab „Widget“ oder das Menü des Widgets) markiert alles, was die Feeds des Widgets gerade haben; „Rückgängig“ in der Meldung nimmt es zurück. Einträge, die aus dem Feed verschwunden sind, werden vergessen.'
			},
			privacy: {
				title: 'Was Feed-Server sehen',
				text: 'Bevor du einen Feed hinzufügst, wird nichts abgeholt. Der Server des Feeds sieht die IP-Adresse dessen, der ihn abholt – dieses Browsers oder deines Hub – und wann. Einträge werden als reiner Text gezeigt, Formatierung aus Feeds bleibt weg. Die Ansichten „Mit Bildern“ und „Kacheln“ zeigen die Bilder der Einträge: Dein Browser lädt sie von den Servern des Feeds, die dann auch deine IP-Adresse sehen. „Mit Text“ und „Nur Titel“ laden keine Bilder.',
				tip: 'Sollen die Server des Feeds deinen Browser nicht sehen, wähle „Mit Text“ oder „Nur Titel“.'
			}
		}
	}
};

export default help;
