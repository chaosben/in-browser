import { BRAND } from '@in-browser/brand/brand.js';
import type enHelp from './help.en.js';

/** CORS rule a bucket needs for the site (help page “Connected folders”) */
const s3Cors = JSON.stringify([{ AllowedOrigins: [BRAND.suiteUrl], AllowedMethods: ['GET', 'HEAD', 'PUT', 'POST', 'DELETE'], AllowedHeaders: ['*'], ExposeHeaders: ['ETag'], MaxAgeSeconds: 3600 }]);

const install = {
	unix: `curl -fsSL ${BRAND.suiteUrl}/hub/install.sh | sh`,
	windows: `irm ${BRAND.suiteUrl}/hub/install.ps1 | iex`
};

const help: typeof enHelp = {
	title: 'Hilfe',
	intro: 'Wie die Tools von in-browser funktionieren, wo deine Dateien liegen und wie sich deine Geräte synchronisieren.',
	searchLabel: 'Hilfe durchsuchen',
	searchPlaceholder: 'Ganze Hilfe durchsuchen …',
	noMatch: (query) => `Nichts in der Hilfe passt zu „${query}“.`,
	suite: 'Alles rund um in-browser',
	tools: 'Tools',
	toolTitle: (tool) => `Hilfe zu ${tool}`,
	toolSummary: (tool) => `Alles zu ${tool}, Schritt für Schritt`,
	openTool: (tool) => `${tool} öffnen`,
	contents: 'Inhalt',
	allHelp: 'Ganze Hilfe',

	pages: {
		storage: {
			title: 'Deine Dateien und der Speicher',
			summary: 'Wo deine Dateien liegen, wie viel Platz sie brauchen und wie du eine Kopie behältst',
			topics: {
				where: {
					title: 'Wo deine Dateien liegen',
					items: {
						browser: {
							title: 'In deinem Browser, nicht auf einem Server',
							text: 'Jedes Tool von in-browser speichert in einen Speicher deines Browsers auf diesem Gerät. Nichts wird hochgeladen – es gibt keinen Server, der deine Dateien speichern könnte. Alle Tools teilen sich diesen Speicher: eine PDF aus dem PDF-Editor, ein Projekt aus der Bildschirmaufnahme und ein Text aus dem Texteditor sind dort Dateien. Das Tool Dateien zeigt und verwaltet sie, wie der Dateimanager deines Rechners.'
						},
						perBrowser: {
							title: 'Ein Speicher pro Browser',
							text: 'Der Speicher gehört zu diesem Browser auf diesem Gerät. Ein anderer Browser, ein anderes Browserprofil oder ein privates Fenster hat einen eigenen, leeren Speicher. Wenn du die Websitedaten dieser Seite löschst oder den Browser zurücksetzt oder deinstallierst, ist er weg.',
							tip: 'Halte eine Kopie woanders – in einem Ordner auf deinem Rechner oder auf deinen anderen Geräten –, wenn dir deine Dateien wichtig sind.'
						},
						kept: {
							title: 'Dauerhaft aufbewahrt',
							text: 'Wenn du zum ersten Mal etwas speicherst, bittet in-browser den Browser, seinen Speicher auch dann zu behalten, wenn der Platz knapp wird. Chrome und Edge entscheiden das selbst (eher bei einer Seite, die du oft benutzt oder installiert hast), Firefox fragt dich. Safari löscht die Daten von Seiten, die du sieben Tage nicht geöffnet hast; auf dem Home-Bildschirm (iPhone, iPad) oder im Dock (Mac) behält eine Seite ihre Daten. Solange der Browser nicht zugestimmt hat und nichts synchronisiert wird, steht in der Fußzeile von Dateien „Der Browser kann diesen Speicher leeren“.',
							tip: 'Verlass dich nicht allein auf den Browser: Synchronisiere mit einem Ordner auf deinem Rechner oder mit einem anderen Gerät. Dann kostet dich ein geleerter Speicher nichts.'
						},
						tabs: {
							title: 'Mehrere Tabs',
							text: 'Alle Tabs dieses Browsers sehen dieselben Dateien. Änderungen aus einem anderen Tab erscheinen von selbst. Ein Dokument, das in einem Tab zum Bearbeiten offen ist, kann in einem zweiten gesperrt sein – das Tool sagt es dann.'
						},
						connected: {
							title: 'Ordner, die auf deinem Rechner bleiben',
							text: 'Neben Meine Dateien kann Dateien Ordner auf deinem Rechner live öffnen („Verbunden“). Sie belegen keinen Platz im Browserspeicher.',
							link: { href: '/help/connected', label: 'Verbundene Ordner' }
						}
					}
				},
				copy: {
					title: 'Eine Kopie behalten',
					items: {
						folder: {
							title: 'Ordner auf deinem Rechner',
							text: 'Wähle in Dateien „Ordner auf deinem Rechner“ → „Ordner wählen“. Bevor etwas kopiert wird, zeigt „Ordner auswählen“, was hierher käme und was dorthin ginge; „Synchronisieren starten“ legt los. Ab dann werden die Dateien in beide Richtungen mit diesem echten Ordner synchronisiert: Die neuere Version gewinnt, Löschungen im Ordner bestätigst du, bevor sie hier gelten. Das Synchronisieren läuft, solange in-browser in diesem Browser offen ist – die Übersicht oder irgendein Tool. Nach einem Neustart fragt der Browser vielleicht erneut nach Zugriff: In den Sync-Einstellungen steht dann „Pausiert“, und „Zugriff erlauben“ setzt fort. Sagt der Browser Nein, bietet eine Meldung „Ordner neu wählen“ an: Wähle denselben Ordner, und das Synchronisieren geht dort weiter, wo es war – nichts wird neu eingerichtet oder neu verglichen. Antwortet er gar nicht, bietet die Meldung „Seite neu laden“ an; danach lässt dich „Zugriff erlauben“ den Ordner neu wählen. Nimm dafür nicht „Trennen“: Wählst du den Ordner danach, beginnt die Einrichtung von vorn. Ein Projekt der Bildschirmaufnahme liegt dort als Ordner, z. B. „Reise.screencapture“, mit seinen Aufnahmen darin – lass seinen Inhalt, wie er ist. Nur Chrome und Edge am Rechner können auf Ordner zugreifen.',
							tip: 'Wähle einen Ordner, den dein Sync-Programm (Syncthing, Nextcloud, Dropbox …) oder deine Datensicherung schon erfasst – dann kommen deine Dateien von selbst auf deine anderen Rechner und in die Sicherung. Fragt der Browser erneut nach Zugriff, wähle „Bei jedem Besuch zulassen“, dann läuft das Synchronisieren ohne Nachfrage weiter.'
						},
						devices: {
							title: 'Auf deinen anderen Geräten',
							text: 'Verbinde dein Telefon, deinen Laptop oder dein Tablet in Dateien unter „Deine Geräte“: Die Dateien synchronisieren sich dann untereinander, von Gerät zu Gerät verschlüsselt. Jedes Gerät hat eine vollständige Kopie.',
							link: { href: '/help/sync', label: 'Synchronisieren zwischen deinen Geräten' }
						},
						download: {
							title: 'Herunterladen',
							text: 'Markiere in Dateien die gewünschten Dateien und dann „Herunterladen“, oder „Als ZIP herunterladen“ für einen Ordner oder mehrere Dateien. Die meisten Tools exportieren ihre Dokumente außerdem in gängige Formate, z. B. Bildschirmaufnahmen als MP4.'
						}
					}
				},
				space: {
					title: 'Speicherplatz',
					items: {
						quota: {
							title: 'Wie viel passt',
							text: 'Browser geben einer Seite einen Anteil am freien Platz des Geräts – meist einen großen. Die Fußzeile von Dateien zeigt, wie viel in-browser belegt und wie viel der Browser erlaubt. Aufnahmen und importierte Videos brauchen den meisten Platz, Texte sehr wenig. Ist der Speicher voll, sagt das Speichern es („… passt nicht mehr: Der Speicher dieses Browsers ist voll“), und die Synchronisierung lässt Dateien aus, die nicht passen, bis wieder Platz ist.'
						},
						free: {
							title: 'Platz freigeben',
							text: 'Was du löschst, landet zuerst im Papierkorb und belegt dort weiter Platz. Frei wird er, wenn der Papierkorb geleert wird – von Hand in Dateien („Papierkorb“ → „Papierkorb leeren“) oder von selbst nach der Zeit, die du in den Einstellungen („Papierkorb“) gewählt hast.',
							link: { href: '/help/sync#trash', label: 'So funktioniert der Papierkorb' }
						}
					}
				}
			}
		},

		sync: {
			title: 'Synchronisieren zwischen deinen Geräten',
			summary: 'Verbinde Telefon, Laptop und Tablet – von Gerät zu Gerät verschlüsselt, ohne Konto',
			topics: {
				basics: {
					title: 'So funktioniert’s',
					items: {
						meeting: {
							title: 'Von Gerät zu Gerät verschlüsselt',
							text: 'Deine Geräte tauschen ihre Dateien verschlüsselt aus, ohne Konto. Sie treffen sich an einem Treffpunkt, der Teil der Website von in-browser ist: Er reicht die Daten weiter, kann sie nicht lesen und speichert nichts. So klappt es aus jedem Netz, das die Website erreicht – zu Hause, über Mobilfunk, im Firmennetz –, ohne etwas einzurichten. Jedes Gerät hat eine vollständige Kopie der synchronisierten Dateien und funktioniert auch ohne die anderen.'
						},
						connected: {
							title: 'Nur Meine Dateien',
							text: 'Synchronisiert werden Meine Dateien. Ordner unter „Verbunden“ bleiben, wo sie sind, und reisen nicht zu deinen anderen Geräten.',
							link: { href: '/help/connected', label: 'Verbundene Ordner' }
						},
						when: {
							title: 'Wann sich Geräte synchronisieren',
							text: 'Zwei Geräte synchronisieren sich, solange auf beiden in-browser offen ist – ein Tab reicht, die Seite mit allen Tools oder irgendein Tool, auch im Hintergrund. Auf dem Telefon muss die Seite im Vordergrund sein. Wechselst du von einem Tool in ein anderes, zur Übersicht oder zu einem anderen Dokument, bleiben die Verbindungen dieses Tabs bestehen; nur wenn die Seite neu geladen (oder der Tab geschlossen) wird, sucht er deine Geräte neu – das dauert ein paar Sekunden. Was ein Gerät verpasst hat, holt es nach, sobald es wieder auf eines der anderen trifft – auch über ein drittes: Was dein Laptop vom Hub bekommen hat, bekommt dein Telefon vom Laptop. Jedes Gerät weiß, was die anderen haben, auch wenn es das über ein anderes Gerät erfahren hat: Ein Gerät, das nicht offen ist, zeigt „aktuell“ mit wann und von wem es zuletzt gesehen wurde („zuletzt vor 2 Stunden von Laptop gesehen“), und die Fußzeile sagt „Alle Geräte aktuell“. Ein Gerät, dem noch Änderungen fehlen könnten, zeigt die Fußzeile nur als Warnsymbol – sein Tooltip und sein Menü nennen das Gerät („Laptop wahrscheinlich nicht aktuell“); „Dieses Gerät ist nicht aktuell“ sagt, dass ein anderes Änderungen hat, die diesem noch fehlen.',
							tip: 'Sind deine Geräte selten gleichzeitig offen, richte einen Hub auf einem Rechner oder Heimserver ein, der immer läuft: Er synchronisiert sich mit jedem Gerät, sobald es offen ist.'
						},
						hub: {
							title: 'Immer an: der Hub',
							text: 'Ein kleines Programm für einen Rechner oder Heimserver, das sich wie ein Browser zu deinen Geräten gesellt und die Dateien in einem gewöhnlichen Ordner hält. Änderungen kommen dann auch an, wenn deine anderen Geräte nie gleichzeitig online sind.',
							link: { href: '/help/hub', label: 'Hub einrichten' }
						},
						browsers: {
							title: 'Browser',
							text: 'Das Synchronisieren zwischen Geräten funktioniert in aktuellen Versionen von Chrome, Edge, Firefox und Safari, am Rechner und auf dem Telefon.'
						}
					}
				},
				connect: {
					title: 'Ein Gerät verbinden',
					items: {
						first: {
							title: 'Auf einem Gerät, das du schon nutzt',
							text: 'Öffne Dateien, dann „Deine Geräte“ → „Geräte verbinden“. Gib diesem Gerät einen Namen, an dem du es erkennst, z. B. „Laptop Büro“, und wähle „Verbinden“. Ein QR-Code und ein Schlüssel erscheinen. Für weitere Geräte später: „Deine Geräte“ → „Gerät hinzufügen“.'
						},
						second: {
							title: 'Auf dem neuen Gerät',
							text: 'Scanne den QR-Code mit der Kamera deines Telefons – der Link öffnet dort in-browser. Oder öffne Dateien auf dem neuen Gerät, wähle „Deine Geräte“ → „Schlüssel eingeben“ und tippe den Schlüssel ein. Lass in-browser auf dem ersten Gerät offen, bis das neue verbunden ist.'
						},
						key: {
							title: 'Der Schlüssel',
							text: 'Ein Schlüssel gilt einmal, 24 Stunden lang und nur, solange das Gerät online ist, das ihn zeigt.',
							tip: 'Wer den Schlüssel hat, kann ein Gerät verbinden und alle synchronisierten Dateien lesen und ändern. Gib ihn nur auf deinen eigenen Geräten ein und schick ihn nie jemandem.'
						},
						setup: {
							title: 'Erst ansehen, dann synchronisieren',
							text: 'Gleich nach dem Verbinden zeigt das neue Gerät „Wähle, was dieses Gerät synchronisiert“: jeden Ordner mit dem, was hierher käme („… kommt hierher“), was nur dieses Gerät hat („… geht an deine Geräte“), und den freien Platz im Browser. Nichts wird übertragen, bis du „Synchronisieren starten“ wählst. Ordner, die die Größe aus den Einstellungen erreichen („groß“) oder nicht in den freien Platz passen („passt nicht“), sind zuerst abgewählt – hak sie an, wenn du sie hier haben willst. „Später“ lässt das Gerät warten; „Deine Geräte“ → „Ordner auswählen …“ holt die Auswahl zurück.',
							tip: 'Wähle auf einem Telefon ab, was du dort nicht brauchst (Aufnahmen, Archive) – öffnen kannst du es trotzdem live. Ordner, die nur auf dem neuen Gerät liegen, kannst du nicht abwählen: Sie gehen immer an deine anderen Geräte.',
							link: { href: '/help/settings#sync', label: 'Größe, ab der gefragt wird' }
						},
						folders: {
							title: 'Ordner auswählen',
							text: 'Unter „Ordner auswählen“ legst du pro Gerät fest, welche Ordner es bekommt. Abgewählte Ordner bleiben auf den anderen Geräten und synchronisieren sich dort weiter – nur dieses Gerät bekommt sie nicht, und seine Kopie wird hier gelöscht. Einen Ordner auszulassen löscht ihn nirgendwo sonst. Ein Projekt der Bildschirmaufnahme ist ein Dokument und steht nicht in dieser Liste: Es geht mit dem Ordner, in dem es liegt.',
							tip: 'Lass große Ordner (z. B. Bildschirmaufnahmen) auf einem Telefon mit wenig Platz aus – öffnen kannst du sie trotzdem live.'
						},
						live: {
							title: 'Live von deinen Geräten',
							text: 'Ein Ordner, den dieses Gerät nicht synchronisiert, erscheint trotzdem in Dateien, mit einer Wolke statt des Ordnersymbols. Öffnest du ihn, liest dieses Gerät ihn live von einem deiner Geräte, das ihn hat – einem Hub oder einem Browser mit offenem in-browser. Jedes Tool funktioniert dort: öffnen, speichern, hochladen, umbenennen, löschen (in den Papierkorb jenes Geräts). Videos spielen schon beim Laden, geholt wird nur der Teil, den du ansiehst. Die Änderungen synchronisieren sich von jenem Gerät zu den anderen. Ist keins davon verbunden, sagt Dateien das und nennt, wo der Ordner liegt.',
							tip: 'Ordner, die du auf diesem Gerät selten brauchst: auslassen und live öffnen. Synchronisiere den Ordner wieder („Auf diesem Gerät wieder synchronisieren“), wenn du ihn ohne die anderen Geräte brauchst.'
						}
					}
				},
				changes: {
					title: 'Änderungen, Konflikte und Löschen',
					items: {
						newer: {
							title: 'Auf zwei Geräten geändert',
							text: 'Jedes Gerät weiß, welche Änderungen in seiner Fassung einer Datei stecken. Ein Gerät, das nur noch eine ältere Fassung hat, übernimmt die neuere, von welchem deiner Geräte es sie auch zuerst bekommt – ohne Kopie, und egal, welche Uhr was sagt. Nur wenn eine Datei auf zwei Geräten geändert wurde, bevor eines die Änderung des anderen hatte, bleiben beide Fassungen: Die später geänderte behält den Namen, die andere bleibt als Konfliktkopie daneben erhalten. Ein Projekt der Bildschirmaufnahme ist ein Dokument: Dort bleibt das ganze Dokument, wie es auf diesem Gerät war, als Kopie erhalten, z. B. „Reise (Konflikt Laptop)“ neben „Reise“. Nichts geht verloren; sieh dir beide an und lösche die, die du nicht brauchst. Versteckte Daten der Tools (etwa die Widgets der Startseite oder die Einstellungen) behalten keine Kopie – dort gilt die spätere Änderung. Dafür brauchen alle deine Geräte dieselbe Version von in-browser; ein älteres sagt das und wartet auf sein Update.',
							tip: 'Bevor du auf einem Gerät weitermachst, das länger nicht offen war, öffne zuerst in-browser auf einem deiner anderen Geräte und lass es synchronisieren. Dateien warnt dich, wenn dieses Gerät wahrscheinlich hinterher ist.'
						},
						open: {
							title: 'Eine geöffnete Datei',
							text: 'Ändert sich eine Datei, die du in einem Tool offen hast, woanders – auf einem anderen Gerät, in einem anderen Tab oder durch ein anderes Programm – und hast du keine ungespeicherten Änderungen, fragt das Tool „… wurde woanders geändert“, bevor es die andere Version zeigt. Jedes Tool fragt gleich, einmal pro Version. Hast du ungespeicherte Änderungen, behält das Tool sie und sagt es dir (Texteditor und PDF-Editor pausieren das Speichern und lassen dich in einer Leiste wählen).',
							options: {
								reload: { label: 'Neu laden', text: 'Zeigt die andere Version. Von dir geht nichts verloren – ungespeicherte Änderungen gab es keine.' },
								keep: { label: 'Nicht neu laden', text: 'Zeigt weiter deine Version. Änderst du sie, sagt dir das Tool Bescheid, bevor deine Version die andere ersetzt (die Bildschirmaufnahme schreibt darüber).' },
								dontAsk: { label: 'Nicht mehr fragen, solange die Datei offen ist', text: 'Trifft bei weiteren Änderungen dieselbe Wahl ohne Frage, bis du die Datei schließt. Öffnest du sie wieder, fragt es wieder.' }
							},
							tip: 'Arbeitest du auf zwei Geräten gleichzeitig an derselben Datei? Wähl auf dem, auf dem du nur schaust, „Neu laden“ und „Nicht mehr fragen“.'
						},
						safe: {
							title: 'Was sich zwischendurch ändert, wird nicht überschrieben',
							text: 'Unmittelbar bevor ein Gerät eine Datei überschreibt oder löscht, prüft es, ob sie noch die Version ist, mit der es geplant hat. Hast du sie inzwischen geändert, bleibt deine Änderung und wird beim nächsten Durchgang synchronisiert.'
						},
						deletions: {
							title: 'Löschen',
							text: 'Was du auf einem Gerät löschst, wird auch auf den anderen gelöscht und landet im Papierkorb – auch auf einem Gerät, das inzwischen aus war, egal welches der anderen es zuerst trifft. Eine Datei, die auf einem anderen Gerät geändert wurde, bevor es von der Löschung wusste, bleibt. Eine Löschung wird 180 Tage gemerkt; ein Gerät, das länger weg war, bringt die Datei zurück. Wurden auf einem anderen Gerät viele Dateien auf einmal gelöscht, fragt Dateien vorher: „Hier auch löschen“.'
						},
						large: {
							title: 'Große neue Ordner warten',
							text: 'Käme ein neuer Ordner auf ein Gerät und ist er größer als die Größe in den Einstellungen oder passt nicht in den freien Speicher des Browsers, wartet er: Die Seitenleiste „Sync“ in Dateien sagt „Neuer Ordner … wartet auf deine Bestätigung“, die Fußzeile jedes Tools „Neuer Ordner … wartet“. Alles andere synchronisiert weiter. Für den Ordner auf deinem Rechner gilt dasselbe: Dort zählt, was in den Browser kommt. Ein Hub wartet nie, er hat die Platte für sich.',
							options: {
								sync: { label: 'Synchronisieren', text: 'Der Ordner kommt doch auf dieses Gerät.' },
								exclude: { label: 'Ausschließen', text: 'Dieses Gerät lässt den Ordner aus (er bleibt auf den anderen Geräten, hier öffnet er sich live). Beim Ordner auf deinem Rechner: Er bleibt an beiden Orten und wird nur nicht abgeglichen.' }
							},
							tip: 'Wähle „Synchronisieren“, wenn das Gerät den Platz hat und du den Ordner offline brauchst, sonst „Ausschließen“. Fragt es dir zu oft, erhöhe die Größe mit „Grenze ändern“.',
							link: { href: '/help/settings#sync', label: 'Vor dem Synchronisieren neuer Ordner fragen ab' }
						}
					}
				},
				trash: {
					title: 'Papierkorb',
					items: {
						everywhere: {
							title: 'Auf allen deinen Geräten',
							text: 'Was du in Dateien löschst – oder ein Projekt in seinem Tool –, landet im Papierkorb, und zwar auf jedem Gerät. So holst du es auf jedem davon zurück: Dateien → „Papierkorb“ → „Wiederherstellen“.'
						},
						keep: {
							title: 'Wie lange',
							text: 'Wie lange Gelöschtes bleibt (30 Tage, wenn du nichts änderst), stellst du unter „Einstellungen“ (Zahnrad oben rechts) → „Papierkorb“ ein, für all deine Geräte.',
							link: { href: '/help/settings#trash', label: 'Wie lange wählen' }
						},
						folder: {
							title: 'In einem Ordner auf der Festplatte',
							text: 'Im synchronisierten Ordner auf deinem Rechner und bei einem Hub ist der Papierkorb der versteckte Ordner „.in-browser-trash“. Dateien, die du in so einem Ordner mit einem anderen Programm löschst, werden als Löschung synchronisiert – die behält der Papierkorb deines Systems.'
						},
						versions: {
							title: 'Frühere Versionen',
							text: 'Ersetzt oder löscht eine Synchronisation auf einem Gerät eine Datei, weil sie woanders geändert wurde, bleibt die Fassung von dort auf diesem Gerät erhalten – nicht synchronisiert, jedes Gerät behält seine eigenen. So gelöschte Dateien (z. B. im synchronisierten Ordner mit einem anderen Programm) liegen im Papierkorb mit dem Vermerk „nur auf diesem Gerät“; von einer ersetzten Datei findest du die Fassung von vor dem letzten Ersetzen unter „Frühere Version …“ im Menü der Datei in Dateien. Je Datei bleibt nur diese eine – eine Datei, die du woanders oft speicherst, füllt den Speicher nicht mit ihrer Vergangenheit. Wiederherstellen legt eine Kopie neben die Datei, nie darüber. Sie bleiben so lange, wie der Papierkorb Gelöschtes behält; wird der Speicher des Browsers knapp, gehen die ältesten zuerst. Der Papierkorb in Dateien zeigt, wie viel die Fassungen ersetzter Dateien auf diesem Gerät belegen, und „Papierkorb leeren“ entfernt sie auch. Ein Hub behält sie im Ordner „versions“ seiner Instanz.',
							tip: 'Hat eine Synchronisation etwas überschrieben, das du behalten wolltest? Sieh unter „Frühere Version …“ dieser Datei auf dem Gerät nach, auf dem du zuletzt die richtige Fassung hattest.',
							link: { href: '/help/files', label: 'Frühere Versionen in Dateien' }
						}
					}
				},
				devices: {
					title: 'Geräte verwalten',
					items: {
						remove: {
							title: 'Ein Gerät entfernen',
							text: 'Öffne in Dateien unter „Deine Geräte“ das Menü eines Geräts und wähle „Gerät entfernen“. Es kann sich nicht mehr verbinden und bekommt nichts Neues. Was es schon hat, bleibt darauf – aus der Ferne löschen geht nicht.',
							tip: 'Telefon verloren? Entferne es gleich von einem anderen Gerät aus; die übrigen Geräte nutzen dann neue Verbindungsgeheimnisse.'
						},
						leave: {
							title: 'Dieses Gerät trennen',
							text: '„Dieses Gerät trennen“ beendet das Synchronisieren hier. Deine Dateien bleiben auf diesem Gerät und auf den anderen; später kannst du es mit einem neuen Schlüssel wieder verbinden.'
						}
					}
				},
				privacy: {
					title: 'Datenschutz und Sicherheit',
					items: {
						encrypted: {
							title: 'Durchgehend verschlüsselt',
							text: 'Dateien gehen von Gerät zu Gerät verschlüsselt: Nur deine Geräte haben die Schlüssel, und der Treffpunkt, der sie weiterreicht, kann sie nicht lesen. Jedes Gerät hat ein eigenes Schlüsselpaar, das es nie verlässt; ein Gerät kommt nur mit einem Einmalschlüssel von einem deiner Geräte dazu.'
						},
						atRest: {
							title: 'Auf den Geräten selbst',
							text: 'Auf jedem Gerät – im Browser, im synchronisierten Ordner auf deinem Rechner, auf einem Hub – liegen die Dateien, wie sie sind, lesbar für jeden, der an dieses Gerät kommt. Für das, was dort unlesbar bleiben soll, nimm einen verschlüsselten Ordner: Nur seine verschlüsselte Form reist und wird gespeichert, und er öffnet sich nur mit seinem Passwort.',
							link: { href: '/help/connected#encrypted', label: 'Verschlüsselte Ordner' }
						},
						meeting: {
							title: 'Was Dritte sehen',
							text: 'Jedes Gerät – auch ein Hub – hält eine Verbindung zum Treffpunkt deiner Geräte, den Cloudflare als Teil der Website betreibt. Er sieht die IP-Adresse, den Zeitpunkt und die Datenmenge, aber nicht deine Dateien, Datei- oder Gerätenamen, und er speichert nichts. Deine Geräte sehen die IP-Adresse der anderen nicht.',
							link: { href: '/data-protection', label: 'Wer was sieht' }
						}
					}
				},
				trouble: {
					title: 'Wenn sich Geräte nicht verbinden',
					items: {
						meetingUnreachable: {
							title: '„Der Treffpunkt deiner Geräte ist nicht erreichbar“',
							text: 'Steht in der Geräteliste in Dateien (mit „Mehr dazu“) und im Menü des Sync-Symbols unten rechts, das dann das Warnsymbol zeigt. Dieses Gerät erreicht den Treffpunkt nicht, deshalb wird gerade nichts mit deinen anderen Geräten synchronisiert. Es wird von selbst erneut versucht – prüfe deine Internetverbindung. Deine Dateien auf diesem Gerät bleiben nutzbar, und Verpasstes wird danach nachgeholt.'
						},
						meetingPaused: {
							title: '„Die Synchronisation mit deinen Geräten pausiert bis …“',
							text: 'Der Treffpunkt ist kostenlos und begrenzt: Er reicht pro Tag höchstens 1 GB für deine Gruppe von Geräten und 2 GB für eine Internetadresse weiter (meist alle Geräte hinter demselben Router). Ist das verbraucht, pausiert die Synchronisation bis zum nächsten Tag – der Tag wechselt um 00:00 UTC, die Meldung nennt die Uhrzeit – und geht dann von selbst weiter. Nichts geht verloren, und du musst nichts tun.',
							tip: 'Große Mengen – Aufnahmen, Archive? Lass solche Ordner auf Geräten weg, die sie nicht brauchen („Ordner wählen“), oder nimm sie über einen Ordner auf deinem Rechner mit, den dein eigenes Sync-Programm erfasst. Ganz ohne Tagesmenge: Lass deine Geräte sich an einem eigenen Hub treffen.',
							link: { href: '/help/hub#meeting', label: 'Der Hub als Treffpunkt' }
						},
						hubUnreachable: {
							title: '„Der Hub …, an dem sich deine Geräte treffen, ist nicht erreichbar“',
							text: 'Deine Geräte treffen sich an einem Hub statt am Treffpunkt von in-browser („Sync-Einstellungen“ → „Treffpunkt“), und dieses Gerät erreicht ihn nicht: Der Hub ist aus, seine Adresse führt aus diesem Netz nicht zu ihm, sein Zertifikat wird nicht angenommen, oder dem Browser wurde nicht erlaubt, Geräte im lokalen Netzwerk zu erreichen. Nichts synchronisiert, bis er zurück ist; es wird von selbst wieder versucht.',
							link: { href: '/help/hub#meeting', label: 'Der Hub als Treffpunkt' }
						},
						unreachable: {
							title: '„online, aber nicht erreichbar“',
							text: 'Beide Geräte erreichen den Treffpunkt, aber zwischen ihnen kam noch keine Verbindung zustande. Es wird von selbst erneut versucht; in deinem Netz musst du nichts einrichten. Bleibt es so, sieh unten bei „Diagnose“ nach.'
						},
						outdated: {
							title: '„Braucht ein Update“ oder „Hat eine neuere Version“',
							text: 'Geräte synchronisieren nur, solange auf ihnen dieselbe Version läuft. „Braucht ein Update“: Auf dem anderen Gerät läuft eine ältere – öffne dort in-browser und lade die Seite neu. „Hat eine neuere Version“: Dieses Gerät ist das ältere – lade diese Seite neu. Ein Hub aktualisiert sich innerhalb einer Stunde selbst.'
						},
						diagnostics: {
							title: 'Diagnose',
							text: 'In Dateien zeigt „Deine Geräte“ → „So funktioniert’s“ → „Für Experten“, ob der Treffpunkt erreicht wird und wie jedes Gerät verbunden ist. „Diagnose kopieren“ kopiert das für eine Fehlermeldung.'
						}
					}
				}
			}
		},

		connected: {
			title: 'Verbundene Ordner',
			summary: 'Öffne einen Ordner auf deinem Rechner, einen WebDAV-Server oder S3-Speicher live in jedem Tool, entsperre verschlüsselte Ordner – und gib Dateien für einen Gast frei',
			topics: {
				basics: {
					title: 'Meine Dateien und Verbunden',
					items: {
						rule: {
							title: 'Zwei Arten von Speicher',
							text: '„Meine Dateien“ liegen im Speicher deines Browsers und reisen mit deinen Geräten. Was unter „Verbunden“ steht, gehört nicht dazu und reist nie mit deinen Geräten. Ein Ordner auf deinem Rechner oder einem Server bleibt, wo er ist: in-browser öffnet ihn live, liest und speichert direkt dort und behält keine Kopie. Was dir jemand freigibt, ist die eine Ausnahme: Es wird in diesen Browser kopiert, damit es ohne das freigebende Gerät funktioniert, liegt getrennt von Meine Dateien und wird gelöscht, wenn die Freigabe endet. Trennst du eines davon, bleibt nichts davon im Browser. Ein verschlüsselter Ordner ist umgekehrt: Seine verschlüsselten Dateien liegen in Meine Dateien und reisen mit ihnen – nur was du entschlüsselt unter „Verbunden“ siehst, bleibt in diesem Browser.'
						},
						everywhere: {
							title: 'In jedem Tool',
							text: 'Verbundene Ordner erscheinen in Dateien in der Seitenleiste „Ordner“ unter Meine Dateien und im Öffnen- und Speichern-Dialog der Tools (die Auswahl vor dem Ordnerpfad). Jedes Tool öffnet und speichert direkt dort: Texte im Texteditor, PDFs im PDF-Editor, Projekte und Aufnahmen in der Bildschirmaufnahme. Die Startseite der Bildschirmaufnahme zeigt Projekte aus verbundenen Ordnern, sobald du sie dort angelegt oder geöffnet hast – verbundene Ordner werden nicht durchsucht, sie können groß sein.'
						},
						notSynced: {
							title: 'Nicht synchronisiert',
							text: 'Ein verbundener Ordner wird weder mit deinen anderen Geräten synchronisiert noch mit dem Ordner, mit dem du Meine Dateien synchronisierst. Jedes Gerät hat seine eigenen Verbindungen.',
							tip: 'Soll ein Ordner auf deinem Rechner eine Kopie von Meine Dateien halten? Nimm stattdessen das Synchronisieren mit einem Ordner (Dateien → „Sync“ → „Ordner auf deinem Rechner“). Willst du Dateien dort bearbeiten, wo sie liegen, z. B. den Projektordner eines anderen Programms? Verbinde ihn.',
							link: { href: '/help/sync', label: 'Synchronisieren zwischen deinen Geräten' }
						}
					}
				},
				use: {
					title: 'Einen Ordner verbinden',
					items: {
						connect: {
							title: 'Verbinden',
							text: 'Klick in Dateien auf „Verbinden …“ (Registerkarte „Verbinden“ oder in der Seitenleiste „Ordner“ unter Meine Dateien) und wähle, was du verbinden willst: „Ordner auf diesem Rechner …“, „WebDAV-Server …“, „S3-Speicher …“ oder „Verschlüsselter Ordner in Meine Dateien …“ (unten). Bei einem Ordner fragt der Browser, ob in-browser ihn ansehen und bearbeiten darf; das können nur Chrome und Edge am Computer. Server gehen in jedem Browser, auch auf Telefonen. Die Verbindung erscheint dann mit ihrem Namen in der Seitenleiste „Ordner“ unter Meine Dateien.'
						},
						access: {
							title: 'Zugriff nach einem Neustart',
							text: 'Browser fragen nach einem Neustart meist erneut nach dem Zugriff. Der Ordner zeigt dann „Zugriff erlauben“; ein Klick, und er ist wieder da. Tools, die dort speichern, sagen es in ihrem Speicherstatus, und ihre Meldungen, Öffnen-Dialoge und Startseiten bieten ebenfalls „Zugriff erlauben“ an. Lehnt der Browser ab, bietet eine Meldung „Ordner neu wählen“ an: Wähle denselben Ordner, und die Verbindung läuft mit ihrem Namen und ihren gemerkten Dokumenten weiter. Antwortet er gar nicht, bietet die Meldung „Seite neu laden“ an; danach lässt dich „Zugriff erlauben“ den Ordner neu wählen.',
							tip: 'Wähle „Bei jedem Besuch erlauben“, wenn der Browser fragt – dann bleibt er verbunden.'
						},
						manage: {
							title: 'Name und trennen',
							text: 'Ein verbundener Ordner trägt immer den Namen des Ordners auf deinem Rechner, ein Server den Namen, den du ihm gegeben hast („Bearbeiten …“ in seinem Menü ändert ihn, zusammen mit Adresse und Anmeldedaten). „Trennen“ – im Menü des verbundenen Ordners (Rechtsklick in der Seitenleiste „Ordner“) oder in der Registerkarte „Verbinden“, solange er offen ist – entfernt ihn aus in-browser, ohne darin etwas zu löschen.'
						},
						deleting: {
							title: 'Löschen',
							text: 'Ein verbundener Ordner hat keinen Papierkorb von in-browser. Löschen fragt dort vorher und löscht dann endgültig; auch im Papierkorb deines Systems landet es nicht. Auf einem Server ist es ebenso weg – Nextcloud und ownCloud behalten Gelöschtes in ihrem eigenen Papierkorb auf dem Server.'
						}
					}
				},
				servers: {
					title: 'WebDAV und S3',
					items: {
						webdav: {
							title: 'WebDAV-Server',
							text: '„Verbinden …“ → „WebDAV-Server …“ fragt nach der Adresse eines Ordners auf dem Server, deinem Benutzernamen und Passwort. Bei Nextcloud steht die Adresse unter „Dateien-Einstellungen“ → „WebDAV“, z. B. https://cloud.example.com/remote.php/dav/files/anna/. „Verbinden“ probiert sie zuerst aus und behält die Verbindung nur, wenn sich der Ordner auflisten lässt.',
							tip: 'Nimm ein App-Passwort (Nextcloud, ownCloud: Einstellungen → Sicherheit) statt deines echten Passworts – du kannst es jederzeit widerrufen, ohne sonst etwas zu ändern.'
						},
						s3: {
							title: 'S3-Speicher',
							text: '„Verbinden …“ → „S3-Speicher …“ nimmt einen Bucket von Amazon S3, Cloudflare R2, Backblaze B2, Wasabi, MinIO oder anderem S3-kompatiblem Speicher. „Anbieter“ füllt Endpunkt, Region und Adressierung aus; bei R2 trägst du deine Account-ID in den Endpunkt ein. „Ordner im Bucket“ öffnet nur diesen Ordner; leer den ganzen Bucket.',
							options: {
								bucket: { label: 'Bucket und Region', text: 'So, wie dein Anbieter sie zeigt. R2 nimmt „auto“ als Region.' },
								pathStyle: { label: 'Bucket im Pfad (Path-Style-Adressen)', text: 'An für MinIO und die meisten selbst betriebenen Speicher; aus für AWS (der Standard jedes Anbieters ist voreingestellt).' },
								keys: { label: 'Zugriffsschlüssel-ID und geheimer Zugriffsschlüssel', text: 'Leg einen Schlüssel an, der nur diesen Bucket lesen und schreiben darf.' }
							},
							tip: 'Gib in-browser einen eigenen Schlüssel nur für diesen einen Bucket – geht das Gerät verloren, löschst du nur diesen Schlüssel.'
						},
						cors: {
							title: 'Der Server muss den Browser zulassen (CORS)',
							text: 'Ein Browser darf nur mit einem Server sprechen, der in-browser zulässt. Ohne das sagt „Verbinden“: „Der Server ist nicht erreichbar oder erlaubt keinen Zugriff aus dem Browser (CORS)“. Für S3 gib dem Bucket eine CORS-Regel, die den Ursprung von in-browser (siehe unten), die Methoden GET, HEAD, PUT, POST und DELETE und alle Header erlaubt und den Header ETag freigibt. Für WebDAV muss der Server die Methoden OPTIONS, PROPFIND, GET, PUT, MKCOL, DELETE und MOVE von diesem Ursprung beantworten und die Header Authorization, Depth, Destination, Overwrite, Range, If-Match und Content-Type erlauben.',
							code: s3Cors
						},
						https: {
							title: 'Nur HTTPS',
							text: 'Browser lassen eine HTTPS-Seite keinen reinen HTTP-Server nutzen, ein NAS unter http://192.168.… lässt sich also nicht verbinden. Nimm seine HTTPS-Adresse mit gültigem Zertifikat. Ein Server auf diesem Rechner (http://localhost) geht.'
						},
						secrets: {
							title: 'Passwort und Schlüssel',
							text: 'Das Passwort oder der geheime Schlüssel bleibt auf diesem Gerät, verschlüsselt mit einem Schlüssel, den der Browser verwahrt und nie herausgibt. Es wird nie synchronisiert – verbinde den Server auf jedem Gerät, auf dem du ihn willst. Lehnt der Server sie später ab, bieten Meldungen „Anmeldedaten ändern“ an.'
						},
						changes: {
							title: 'Änderungen auf dem Server',
							text: 'Ein Server sagt dem Browser nicht, wenn sich dort etwas ändert. Dateien schaut wieder nach, wenn du zum Tab zurückkommst, und alle 30 Sekunden, solange er offen ist.'
						}
					}
				},
				encrypted: {
					title: 'Verschlüsselte Ordner',
					items: {
						what: {
							title: 'Verschlüsselte Ordner (gocryptfs)',
							text: 'Ein verschlüsselter Ordner liegt in Meine Dateien, aber alles darin ist verschlüsselt gespeichert – Namen und Inhalte. Zu deinen Geräten, in den synchronisierten Ordner auf deinem Rechner und zu einem Hub reist er deshalb nur verschlüsselt. Sobald du ihn mit seinem Passwort entsperrst, steht er entschlüsselt unter „Verbunden“ als „Name (verschlüsselt)“, und jedes Tool öffnet und speichert dort wie in jedem Ordner; was du speicherst, wird verschlüsselt, bevor es geschrieben wird. In welchem Format er gespeichert wird, wählst du beim Anlegen – gocryptfs oder Cryptomator; mit demselben Passwort öffnet sich der Ordner dann auch auf einem Rechner (und mit Cryptomator auf Handys). Beim Entsperren erkennt in-browser das Format von selbst, also öffnen sich hier auch Ordner, die diese Programme angelegt haben.',
							tip: 'Nimm ihn für das, was überall unlesbar bleiben soll, wohin deine Dateien gehen – ein verlorenes Gerät, der Ordner auf deinem Rechner, ein Heimserver mit Hub. Für alltägliche Dateien reicht Meine Dateien.'
						},
						create: {
							title: 'Anlegen',
							text: 'Öffne in Dateien den Ordner von Meine Dateien, in den er soll, und wähle „Neuer verschlüsselter Ordner …“ (Registerkarte „Start“, Gruppe „Neu“, oder die Registerkarte „Verbinden“). Gib ihm einen Namen, wähle das „Format“ und gib zweimal ein Passwort mit mindestens 8 Zeichen ein. Danach wird einmal der Hauptschlüssel gezeigt: Vergisst du das Passwort, öffnet nur er den Ordner (gocryptfs auf einem Rechner nimmt ihn mit „-masterkey“). Schreib ihn auf oder leg ihn mit „Kopieren“ in einem Passwortmanager ab – in-browser hebt ihn nicht auf und kann ihn nicht noch einmal zeigen. „Fertig“ öffnet den neuen Ordner.',
							options: {
								gocryptfs: { label: '„gocryptfs“ (Standard)', text: 'Öffnet sich auf einem Rechner mit gocryptfs (Linux, macOS) oder cppcryptfs (Windows). Namen und Inhalte sind verschlüsselt; wie viele Dateien und Ordner es gibt und wie groß sie ungefähr sind, bleibt sichtbar. Du bekommst einen Hauptschlüssel zum Aufschreiben.' },
								cryptomator: { label: '„Cryptomator“', text: 'Öffnet sich mit Cryptomator auf Rechnern und Handys. Namen, Inhalte und wie die Ordner ineinander liegen sind verschlüsselt. Hier wird kein Schlüssel gezeigt: Erstelle seinen Wiederherstellungsschlüssel in Cryptomator (in den Tresoroptionen).' }
							},
							tip: 'Nimm gocryptfs, wenn du Linux oder einen Heimserver nutzt, Cryptomator, wenn du den Ordner auch auf dem Handy öffnen willst oder Cryptomator schon nutzt. Ein vergessenes Passwort ohne Hauptschlüssel (gocryptfs) oder Wiederherstellungsschlüssel (Cryptomator) heißt: Niemand kann den Ordner mehr öffnen, auch in-browser nicht – sichere ihn, bevor du etwas hineinlegst.'
						},
						unlock: {
							title: 'Entsperren',
							text: 'Öffnest du einen verschlüsselten Ordner in Meine Dateien, siehst du seine verschlüsselten Dateien und darüber eine Zeile mit „Entsperren …“; dasselbe steht in der Registerkarte „Verbinden“. Oder wähle „Verbinden …“ → „Verschlüsselter Ordner in Meine Dateien …“ und such den Ordner aus – dort, wo alles andere verbunden wird. Gib das Passwort ein und wähle „Entsperren“ – das dauert einen Moment, dann zeigt Dateien den Ordner entschlüsselt. Ein schon einmal entsperrter Ordner steht unter „Verbunden“ mit „Entsperren …“, solange er gesperrt ist; Tools, die ein Dokument darin öffnen, bieten „Entsperren …“ auch in ihren Meldungen an. Ein auf einem Rechner angelegter gocryptfs-Ordner öffnet sich genauso, sobald er in Meine Dateien auf diesem Gerät liegt – z. B. über den synchronisierten Ordner auf deinem Rechner; in einem Ordner, den dieses Gerät auslässt, lässt er sich nicht entsperren.',
							options: {
								session: { label: 'Ohne „Auf diesem Gerät merken“ (Standard)', text: 'Er bleibt in jedem Tab dieses Browsers entsperrt, bis der letzte in-browser-Tab geschlossen wird; dann fragt er wieder nach dem Passwort.' },
								remember: { label: '„Auf diesem Gerät merken“', text: 'Der Hauptschlüssel bleibt in diesem Browser, verschlüsselt mit einem Schlüssel, den der Browser nie herausgibt, und der Ordner entsperrt sich von selbst – ohne auf die Passwortprüfung zu warten. Er verlässt dieses Gerät nie. Wer diesen Browser benutzt, kann den Ordner öffnen.' }
							},
							tip: 'Merk ihn nur auf deinem eigenen Gerät mit Bildschirmsperre und eigenem Benutzerkonto – nie auf einem geteilten oder geliehenen Rechner.'
						},
						lock: {
							title: 'Sperren und trennen',
							text: '„Sperren“ – im Menü des Ordners unter „Verbunden“ oder in der Registerkarte „Verbinden“, während er offen ist – sperrt ihn in jedem Tab dieses Browsers und vergisst einen gemerkten Schlüssel. „Verschlüsselte Dateien zeigen“ im selben Menü führt zum Ordner in Meine Dateien. „Trennen“ entfernt den Eintrag unter „Verbunden“; der Ordner und alles darin bleiben in Meine Dateien.'
						},
						deleting: {
							title: 'Löschen und der Papierkorb',
							text: 'Was du in einem verschlüsselten Ordner löschst, kommt in den Papierkorb von Meine Dateien, weiterhin verschlüsselt – die Meldung bietet „Rückgängig“ an. Im Papierkorb steht es mit seinem verschlüsselten Namen unter dem Ordner, aus dem es kam; Wiederherstellen legt es zurück, und es erscheint wieder entschlüsselt.'
						},
						private: {
							title: 'Nichts Entschlüsseltes wird aufbewahrt',
							text: 'in-browser schreibt nur die verschlüsselte Form in den Speicher des Browsers. Dokumente in einem verschlüsselten Ordner erscheinen nicht unter „Zuletzt geöffnet“ der Tools, und die Dialoge merken sich seine Ordner nicht. Der Texteditor behält ungespeicherte Änderungen einer solchen Datei nur im Arbeitsspeicher (er speichert ohnehin eine Sekunde nach dem Tippen). Ein Export der Bildschirmaufnahme aus einem Projekt darin wird aus dem Browser entfernt, wenn der Export-Dialog schließt – behalte ihn vorher mit „Herunterladen“ oder „In Files speichern …“.'
						},
						limits: {
							title: 'Was er öffnet',
							text: 'gocryptfs: Ordner ab Version 1.3 mit den üblichen Einstellungen (AES-GCM) – nicht solche, die mit „-xchacha“, „-aessiv“, „-plaintextnames“, „-deterministic-names“, „-fido2“, „-tpm2“ oder im Reverse-Modus angelegt wurden. Cryptomator: Tresore im Format 8 (Cryptomator 1.6 und neuer) – keine Tresore von Cryptomator Hub und keine älteren; symbolische Links darin erscheinen nicht. Dateien sagt es, wenn es einen nicht öffnen kann. Dateien, die keine verschlüsselten Namen sind – z. B. Konfliktkopien, die eine Synchronisierung von verschlüsselten Dateien gemacht hat –, erscheinen nicht im entschlüsselten Ordner. Kommt ein Ordner eines Cryptomator-Tresors in den Papierkorb, bleibt sein Inhalt verschlüsselt im Tresor, damit Wiederherstellen ihn zurückbringt; ist der Eintrag im Papierkorb weg, belegt er dort weiter Platz – die Tresorprüfung von Cryptomator kann ihn entfernen.'
						}
					}
				},
				share: {
					title: 'Für einen Gast freigeben',
					items: {
						start: {
							title: 'Einen Ordner oder eine Datei freigeben',
							text: 'Wähle „Freigeben …“ im Menü eines Ordners oder einer Datei in Dateien, „Ordner freigeben …“ unter „Freigaben“ in seiner Seitenleiste – oder „Freigeben …“ auf der Registerkarte „Datei“ von PDF-Editor, Texteditor und Bildschirmaufnahme für das offene Dokument. Wähle, was der Gast darf und wie lange es gilt, dann „Freigeben“: Der Dialog zeigt einen Link und einen QR-Code, und „Vier Wörter zeigen“ gibt Wörter zum Eintippen. Der Gast öffnet es in einem beliebigen aktuellen Browser – ohne Konto, ohne eines deiner Geräte zu sein. Was du freigibst, wird in den Browser des Gasts kopiert und mit diesem Gerät abgeglichen, solange in-browser hier offen ist; eine einzelne Datei öffnet sich dort gleich in ihrem Tool, und der Gast bekommt nur diese Datei, nie das, was daneben liegt.',
							options: {
								view: { label: '„Nur ansehen“ (Standard)', text: 'Öffnen, ansehen und herunterladen. Hier ändert sich nichts.' },
								edit: { label: '„Bearbeiten“', text: 'Auch speichern, hochladen, umbenennen und löschen. Was der Gast löscht, landet hier im Papierkorb; eine freigegebene Datei selbst lässt sich nicht löschen oder verschieben.' }
							},
							tip: 'Gib zum Ansehen frei, um Fotos oder Dokumente weiterzugeben – oder eine Präsentation an einen Rechner am Beamer; nimm „Bearbeiten“, wenn der Gast Dateien zurückbringen soll.'
						},
						words: {
							title: 'Vier Wörter statt des Links',
							text: 'Ein Rechner ohne Kamera kann den QR-Code nicht scannen, und der Link ist lang zum Abtippen. „Vier Wörter zeigen“ im Freigabe-Dialog zeigt vier kurze Wörter in deiner Sprache. Öffne am anderen Rechner in-browser, wähle in Dateien „Verbinden …“ (unter Meine Dateien in der Seitenleiste „Ordner“ oder die Registerkarte „Verbinden“), dann „Freigabe mit vier Wörtern …“, und tippe sie – auf Deutsch oder Englisch, groß oder klein, ä oder ae gleich; das gerade getippte Wort wird ergänzt. Die Wörter gelten einmal und 10 Minuten lang; „Neue Wörter“ macht neue. Sie übergeben nur den eigentlichen Schlüssel der Freigabe: Niemand kann sie rechtzeitig erraten, und nach dem Benutzen öffnen sie nichts mehr. Treffen sich deine Geräte an einem eigenen Hub, zeigt der Dialog die Wörter auch als Adresse zum Eintippen in den Browser; wer nur die Wörter eingibt, nennt dazu den Hostnamen des Hubs.',
							tip: 'Lies die Wörter vor oder zeig deinen Bildschirm – sie gehen nie über einen Chat. Sind sie abgelaufen, bevor die andere Seite sie getippt hat, mach einfach neue.'
						},
						valid: {
							title: 'Wie lange und für wen',
							text: 'Beim Freigeben wählst du, wie lange es gilt: eine Stunde, einen Tag (Standard), eine Woche oder bis du sie beendest – eine vergessene Freigabe endet von selbst. Sie kann jeweils ein Browser nutzen: Solange ein Gast verbunden ist, erfährt ein zweiter Browser, dass die Freigabe gerade in einem anderen Browser geöffnet ist, und versucht es selbst wieder. Wer den Link hat, kommt also hinein, solange niemand sonst drin ist – gib ihn nur deinem Gast und beende Freigaben, die du nicht mehr brauchst. Lass in-browser auf diesem Gerät offen, bis der Gast alles hat und wann immer Änderungen ankommen sollen. Was der Gast schon hat, bleibt dort nutzbar, während dieses Gerät weg ist.'
						},
						guest: {
							title: 'Als Gast',
							text: 'Ein Link zu einer Freigabe fragt zuerst („Diese Freigabe öffnen?“): Das Öffnen verbindet deinen Browser mit dem Gerät dessen, der den Link erstellt hat, und kopiert das Freigegebene auf deines – wähle „Freigabe öffnen“ also nur, wenn du weißt, von wem der Link stammt. Ist in diesem Browser schon eine andere Freigabe offen, wird sie geschlossen und ihre Kopie gelöscht; die Frage sagt es dazu. Ein freigegebener Ordner erscheint dann in Dateien in der Seitenleiste „Ordner“ unter Meine Dateien als „Ordner von“ dem, der ihn freigibt – dem Namen aus dessen Einstellungen („Profil“ → „Dein Name“), sonst dem seines Geräts –, mit einem Schloss, wenn du nur ansehen darfst – dann fehlen dort in den Menüs „Ausschneiden“, „Duplizieren“, „Verschieben nach …“, „Umbenennen“ und „Löschen“, und nichts lässt sich hineinziehen oder hochladen. Du kannst die Dateien in jedem Tool öffnen, herunterladen oder in deine eigenen Dateien kopieren. Was freigegeben ist, wird in deinen Browser kopiert und mit dem freigebenden Gerät abgeglichen; eine Zeile über der Liste sagt, was gerade geschieht („Die Freigabe wird geholt …“ oder dass das freigebende Gerät gerade nicht erreichbar ist – dann siehst du die Freigabe so, wie sie zuletzt war, und kannst sie weiter nutzen). Bevor eine Freigabe geholt wird, die groß ist (standardmäßig ab 1 GB, die Einstellung „Vor dem Synchronisieren neuer Ordner fragen ab“ unter „Sync“) oder nicht in den freien Speicher deines Browsers passt, wirst du gefragt: „Holen“ startet es. Dein Browser merkt sich die Freigabe – auch nachdem er geschlossen war –, bis sie endet, abläuft oder du „Trennen“ wählst. Beendet das freigebende Gerät sie, siehst du sofort „Die Freigabe wurde beendet.“, und ihre Kopie wird aus deinem Browser gelöscht – „Entfernen“ nimmt den Eintrag weg; was du in deine eigenen Dateien kopiert hast, bleibt.'
						},
						copies: {
							title: 'Was beim Gast bleibt',
							text: 'Alles, was du freigibst, wird in den Browser des Gasts kopiert – du hast es ihm bewusst gegeben, und so öffnet es sich auch, wenn dieses Gerät nicht erreichbar ist. Bei „Nur ansehen“ folgt die Kopie nur diesem Gerät: Der Gast kann sie dort nicht ändern, und von ihm kommt nie etwas zurück. Bei „Bearbeiten“ gehen Änderungen in beide Richtungen; haben beide Seiten dieselbe Datei geändert, gilt die neuere Fassung, und die andere bleibt als Kopie mit „(Konflikt …)“ im Namen daneben. Die Kopie liegt getrennt von den eigenen Dateien des Gasts: Sie gehört nicht zu seinen „Meine Dateien“, wird nie zu seinen anderen Geräten synchronisiert und landet nie in einem Ordner auf seinem Rechner. Sie wird gelöscht, wenn die Freigabe endet oder abläuft oder der Gast „Trennen“ wählt – wird der Browser des Gasts nicht mehr geöffnet, dann beim nächsten Öffnen. Was der Gast in seine eigenen Dateien kopiert oder heruntergeladen hat, bleibt bei ihm.',
							tip: 'Gib mit einer Dauer frei, wenn du Dateien an einen Rechner gibst, der nicht deiner ist – die Kopie geht mit der Freigabe. Gib nur frei, was der Gast behalten darf: Eine Kopie, die er während der Freigabe gemacht hat, lässt sich nicht zurückholen.'
						},
						live: {
							title: 'Live mit einem Gast oder deinen Geräten',
							text: 'Startet der Gast – oder eines deiner eigenen Geräte – mit dem, was du freigibst, etwas live, z. B. eine Präsentation einer PDF oder Bilder im Medienplayer, sagt es jedes Tool von in-browser auf deiner Seite in einer Meldung („Dein Gast präsentiert …“) mit dem Weg hinein („Fernsteuern“) – in einem Tab, der im Hintergrund war, sobald du zu ihm zurückkommst; solange es läuft, steht es auch im Menü des Sync-Symbols unten rechts. Diese Live-Verbindungen gehen wie die Freigabe selbst über den Treffpunkt, auf eigenen Verbindungen – eine große Übertragung hält sie nicht auf –, und brauchen auf beiden Seiten offenes in-browser. Die Seite, die du dafür öffnest, übernimmt die Verbindungen dieses Browsers von seinen anderen Tabs, damit ein Handy sie behält, auch wenn diese Tabs schlafen.',
							link: { href: '/help/pdf-editor#present', label: 'Präsentieren mit Fernsteuerung' }
						},
						end: {
							title: 'Eine Freigabe beenden',
							text: 'Deine aktiven Freigaben stehen in Dateien unter „Freigaben“, mit einem Punkt, der grün wird, solange ein Gast verbunden ist. Ein Klick zeigt Link und QR-Code wieder; Rechtsklick (oder gedrückt halten) für „Freigabe beenden“. Beenden trennt den Gast sofort und sagt es ihm; an dem, was du freigegeben hast, ändert sich nichts. Eine Freigabe mit Dauer endet von selbst.'
						}
					}
				}
			}
		},
		hub: {
			title: 'Hub: ein Gerät, das immer läuft',
			summary: 'Halte das Synchronisieren auf einem Rechner oder Heimserver am Laufen, auch wenn kein Browser offen ist',
			topics: {
				about: {
					title: 'Was das ist',
					items: {
						what: {
							title: 'Ein Gerät, das immer läuft',
							text: 'Deine Geräte synchronisieren sich nur, solange auf mindestens zweien in-browser offen ist. Der Hub ist ein kleines Programm für einen Rechner oder Heimserver, der immer an ist: Er gesellt sich wie ein Browser zu deinen Geräten und hält die Dateien in einem gewöhnlichen Ordner. Änderungen kommen dann auch an, wenn deine anderen Geräte nie gleichzeitig online sind, und du kannst in dem Ordner mit jedem Programm arbeiten.'
						},
						meeting: {
							title: 'Über den Treffpunkt',
							text: 'Der Hub hält wie ein Browser eine Verbindung zum Treffpunkt deiner Geräte und trifft sie dort. Dafür muss nichts geöffnet oder weitergeleitet werden – er muss nur die Website erreichen. Was er austauscht, ist von Gerät zu Gerät verschlüsselt und zählt zur Datenmenge, die der Treffpunkt pro Tag weiterreicht. Ein Hub kann auch selbst der Treffpunkt sein – dann gilt keine Tagesmenge, und nichts zwischen deinen Geräten geht über die Website.',
							link: { href: '/help/hub#meeting', label: 'Der Hub als Treffpunkt' }
						},
						needs: {
							title: 'Was du brauchst',
							text: 'Einen Rechner mit Linux, macOS oder Windows, der an bleibt, mit Node.js 26 oder neuer. Root- oder Administratorrechte brauchst du nicht.',
							tip: 'Aktualisierst oder entfernst du eine Node.js-Version, läuft der Hub weiter: Er nimmt bei jedem Start die neueste installierte – auch eine von nvm, fnm, Volta, asdf, mise oder Homebrew.'
						}
					}
				},
				install: {
					title: 'Installieren',
					items: {
						unix: {
							title: 'Linux und macOS',
							text: 'Führe das in einem Terminal aus:',
							code: install.unix
						},
						windows: {
							title: 'Windows',
							text: 'Führe das in der PowerShell aus:',
							code: install.windows
						},
						where: {
							title: 'Was installiert wird',
							text: 'Der Starter nur für deinen Benutzer – in „~/.local/share/in-browser-hub“, unter Windows in „%LOCALAPPDATA%\\in-browser-hub“ – und der Befehl „in-browser-hub“ (unter Linux und macOS eine Verknüpfung in „~/.local/bin“). Das Sync-Programm selbst lädt der Starter und hält ihn aktuell.'
						}
					}
				},
				pair: {
					title: 'Verbinden und starten',
					items: {
						link: {
							title: '1. Link holen',
							text: 'Öffne in Dateien auf einem deiner Geräte „Deine Geräte“ → „Gerät hinzufügen“ und wähle „Link kopieren“.'
						},
						pair: {
							title: '2. Rechner hinzufügen',
							text: 'Der Befehl fragt nach dem Link: Füg ihn dort ein und drück die Eingabetaste. „home“ ist der Name dieser Instanz; der Rechner erscheint unter seinem eigenen Namen bei deinen Geräten.',
							code: 'in-browser-hub pair home',
							tip: 'Der Link ist ein Schlüssel. Auf die Frage hin eingegeben, steht er weder im Verlauf deiner Shell noch in der Liste der laufenden Programme, die andere Benutzer des Rechners sehen. Er darf auch hinter dem Namen stehen („pair home "<link>"“), z. B. in einem Skript.'
						},
						service: {
							title: '3. Dauerhaft laufen lassen',
							text: 'Richtet einen Hintergrunddienst ein: unter Linux einen systemd-Benutzerdienst, unter Windows eine Aufgabe bei der Anmeldung.',
							code: 'in-browser-hub install home',
							tip: 'Unter Linux endet ein Benutzerdienst, wenn du dich abmeldest. Auf einem Server erlaubst du ihm mit „loginctl enable-linger $USER“ weiterzulaufen.'
						},
						commands: {
							title: 'Befehle',
							text: 'Alle Befehle bekommen den Namen der Instanz.',
							options: {
								pair: { label: 'pair <name>', text: 'Fügt eine neue Instanz als Gerät hinzu und fragt nach dem Link aus „Gerät hinzufügen“. „--folder <dir>“ wählt den synchronisierten Ordner (Standard: im Datenordner), „--name <device name>“ den Namen, den deine Geräte sehen, „--exclude <ordner>“ lässt einen Ordner von Meine Dateien aus (für mehrere wiederholen, z. B. „--exclude Videos --exclude Fotos/2019“). Ohne „--exclude“ bekommt der Rechner alles.' },
								listen: { label: 'listen <name> --host <Hostname>', text: 'Gibt der Instanz einen Webserver und macht sie zum Treffpunkt: „--cert <Datei> --key <Datei>“ oder „--behind-proxy“, „--port <Port>“, wenn sie auf einem anderen Port lauscht als dem im Hostnamen; „--off“ nimmt ihn weg.' },
								setup: { label: 'setup <name>', text: 'Fügt eine Instanz mit Webserver ohne die Website als Gerät hinzu: zeigt die Adresse und einen Einrichtungsschlüssel für „Eigener Hub …“ in Dateien. Nimmt „--folder“, „--name“ und „--exclude“ wie „pair“.' },
								friend: { label: 'friend add|list|remove <name> [<Freund>]', text: 'Zugangsschlüssel für andere, deren Geräte sich über diesen Hub treffen dürfen; „--limit <GB pro Tag>“ bei „add“.' },
								run: { label: 'run <name>', text: 'Startet eine Instanz im Vordergrund, z. B. um zuzusehen.' },
								install: { label: 'install <name>', text: 'Lässt sie im Hintergrund und bei jedem Start laufen. „uninstall <name>“ beendet das und behält die Daten.' },
								remove: { label: 'remove', text: 'Nimmt den Hub vom Rechner: die Hintergrunddienste aller Instanzen, den Befehl und den Datenordner mit dem Schlüssel jeder Instanz – auch die Firewall-Regel, die eine frühere Version angelegt hat. Es fragt vorher und dann für jeden synchronisierten Ordner, ob er mitgehen soll – ohne „y“ bleibt er. Node.js bleibt installiert.' },
								status: { label: 'status [<name>]', text: 'Zeigt Geräte, Ordner, Papierkorb und frühere Versionen einer oder aller Instanzen.' },
								update: { label: 'update', text: 'Sucht jetzt nach einer neuen Version statt innerhalb der Stunde.' }
							}
						},
						several: {
							title: 'Mehrere Personen, ein Server',
							text: 'Jede Instanz ist ein eigenes Gerät mit eigenem Ordner. Ein Server kann die Dateien mehrerer Personen halten: „pair anna …“, „pair ben …“.'
						},
						logs: {
							title: 'Protokoll',
							text: 'Unter Linux mit „journalctl --user -u in-browser-hub@home -f“; auf jedem System in der Datei „hub.log“ im Ordner der Instanz. Es nennt, welche Geräte online sind, wann sich eines angemeldet hat, und wie lange jeder Abgleich mit einem Gerät gedauert hat – der Hub gleicht mit einem Gerät zugleich ab, die anderen warten so lange. Keine Dateinamen, außer bei Konfliktkopien.'
						},
						remove: {
							title: 'Entfernen',
							text: 'Entferne den Rechner in Dateien unter „Deine Geräte“ wie jedes andere Gerät; die Instanz beendet sich dann von selbst. Um den Hub auch vom Rechner zu nehmen, führe „in-browser-hub remove“ aus.',
							code: 'in-browser-hub remove'
						},
						trash: {
							title: 'Papierkorb im Ordner',
							text: 'Der Papierkorb deiner Geräte ist der versteckte Ordner „.in-browser-trash“ im synchronisierten Ordner: ein Ordner pro gelöschtem Element. Der Hub leert ihn nach der Zeit, die in Dateien gewählt ist. Dateien, die du selbst im Ordner löschst, werden als Löschung synchronisiert – die behält der Papierkorb deines Systems.',
							link: { href: '/help/sync#trash', label: 'So funktioniert der Papierkorb' }
						}
					}
				},
				meeting: {
					title: 'Der Hub als Treffpunkt',
					items: {
						what: {
							title: 'Statt des Treffpunkts der Website',
							text: 'Deine Geräte treffen sich an einem Treffpunkt, der ihre verschlüsselten Daten weiterreicht. Standard ist der der in-browser-Website, mit einer begrenzten Datenmenge pro Tag. Stattdessen kann ein Hub der Treffpunkt sein: Er bekommt einen kleinen Webserver unter einem Hostnamen von dir, und deine Geräte, deine Gäste und die Adresse mit vier Wörtern laufen über ihn. Dann geht nichts zwischen deinen Geräten über die Website oder Cloudflare, und es gilt keine Tagesmenge. Eine Gruppe von Geräten hat genau einen Treffpunkt.',
							options: {
								site: { label: 'Treffpunkt von in-browser (Standard)', text: 'Nichts einzurichten; geht aus jedem Netz. Pro Tag begrenzt – darüber pausiert die Synchronisation bis zum nächsten Tag.' },
								hub: { label: 'Dein eigener Hub', text: 'Keine Grenze, und nichts geht über Cloudflare. Du brauchst einen Hostnamen, ein Zertifikat und einen offenen Port (unten), und jedes Gerät muss diese Adresse erreichen – ist der Hub aus oder nicht erreichbar, synchronisiert nichts, bis er zurück ist.' }
							},
							tip: 'Nimm deinen eigenen Hub, wenn du viel synchronisierst oder deine Daten nur über deinen eigenen Rechner laufen sollen. Ein Hub, den nur dein Heimnetz erreicht, lässt Geräte unterwegs ohne Synchronisation – gib ihm eine Adresse, die auch von außen geht, wenn du dort synchronisierst.'
						},
						stays: {
							title: 'Was weiterhin von der Website kommt',
							text: 'Die Seiten von in-browser selbst werden weiterhin von der Website geladen, ebenso die Updates des Hubs. Und wenn Geräte, die schon synchronisieren, zu einem Hub umziehen, erfahren die anderen den neuen Treffpunkt dort, wo sie sich bisher trafen: Jedes sieht dort 30 Tage lang nach, nur für diese Nachricht – Dateien gehen dort nie mehr hindurch.'
						},
						needs: {
							title: 'Was der Hub dafür braucht',
							text: 'Einen Hostnamen, unter dem deine Geräte den Hub erreichen (z. B. „hub.example.org“), einen Port, der dafür offen ist (443 oder einen anderen, mit dem Hostnamen genannt: „hub.example.org:8443“) – in der Firewall des Rechners und, von außen, im Router weitergeleitet; der Hub öffnet beides nicht selbst – und ein Zertifikat für diesen Namen. Browser verbinden sich nur mit einem Hub, dessen Zertifikat sie annehmen.',
							options: {
								cert: { label: 'Eigenes Zertifikat', text: '„--cert <Datei> --key <Datei>“: Der Hub spricht selbst https und liest die Dateien neu, wenn sie sich ändern (ein erneuertes Zertifikat braucht keinen Neustart). Die Dateien müssen für deinen Benutzer lesbar sein.' },
								proxy: { label: 'Hinter einem Webserver', text: '„--behind-proxy“: Ein Webserver auf demselben Rechner hat das Zertifikat und reicht die Anfragen weiter. Der Hub ist dann nur von diesem Rechner aus erreichbar.' }
							},
							tip: 'Gäste öffnen eine Freigabe nur, wenn das Zertifikat eines ist, das jeder Browser annimmt (ein öffentliches, z. B. von Let’s Encrypt). Mit einem privaten Zertifikat erreichen nur Geräte den Hub, auf denen du es installiert hast – genug für deine eigenen Geräte, nicht für Gäste.'
						},
						listen: {
							title: '1. Dem Hub seinen Webserver geben',
							text: '„--host“ ist der Name, den deine Geräte benutzen, mit dem Port, wenn er nicht 443 ist; „--port“ ist der Port, auf dem der Hub lauscht, wenn der abweicht (z. B. hinter einem Webserver). „listen <name> --off“ nimmt den Webserver wieder weg – wähle vorher in Dateien einen anderen Treffpunkt.',
							code: 'in-browser-hub listen home --host hub.example.org --cert /path/fullchain.pem --key /path/privkey.pem'
						},
						setup: {
							title: '2. Den Hub ohne die Website hinzufügen',
							text: 'Für einen Hub, der noch keines deiner Geräte ist: Der Befehl zeigt die Adresse und einen Einrichtungsschlüssel (20 Zeichen, gilt einmal, 24 Stunden lang, solange der Befehl läuft). Öffne in Dateien „Sync-Einstellungen“ → „Treffpunkt“ → „Eigener Hub …“, gib beides ein, wähle „Prüfen“ und dann „Hier treffen“. Der Hub wird in einem Schritt eines deiner Geräte und ihr Treffpunkt. Lass ihn danach mit „in-browser-hub install home“ laufen. „--folder“, „--name“ und „--exclude“ wirken wie bei „pair“.',
							code: 'in-browser-hub setup home'
						},
						existing: {
							title: 'Ein Hub, der schon eines deiner Geräte ist',
							text: 'Gib ihm mit „listen“ seinen Webserver, starte ihn neu („in-browser-hub uninstall home“, dann „in-browser-hub install home“) und trag in Dateien unter „Eigener Hub …“ nur seine Adresse ein – das Schlüsselfeld bleibt leer. „Prüfen“ sagt „Das ist dein Hub …“; „Hier treffen“ zieht deine Geräte um. „Standard verwenden“ bringt sie zurück zum Treffpunkt von in-browser; lass den Hub laufen, bis jedes Gerät einmal an war.'
						},
						others: {
							title: 'Weitere Geräte und Gäste',
							text: 'Am Hinzufügen eines Geräts und am Freigeben ändert sich nichts: Der Link aus „Gerät hinzufügen“ und der Link einer Freigabe nennen den Hub, und das Gerät oder der Gast trifft dich dort. Die vier Wörter einer Freigabe werden zu einer Adresse zum Eintippen, „https://hub.example.org/w/“ und dahinter die Wörter – der Hub führt den Browser nach Dateien; er bekommt die Wörter, nie den Schlüssel. Wer nur die Wörter hat, gibt sie unter „Freigabe mit vier Wörtern …“ zusammen mit dem Hostnamen des Hubs ein.'
						},
						locked: {
							title: 'Für andere gesperrt',
							text: 'Der Hub lässt niemanden herein, der bloß seine Adresse kennt. Eine Verbindung kommt nur in einen Raum, der offen ist: die Räume deiner Geräte und die, die eines deiner angemeldeten Geräte für das Hinzufügen eines Geräts oder für eine Freigabe öffnet, solange es verbunden bleibt. Wiederholte Versuche von einer Adresse werden eine Minute lang abgewiesen. Der Hub reicht nur verschlüsselte Daten weiter, die er nicht lesen kann – auch deine.'
						},
						friends: {
							title: 'Für Freunde freigeben',
							text: 'Auch die Geräte von jemand anderem können sich über deinen Hub treffen, ohne deine Geräte zu sein: „friend add“ zeigt einen Zugangsschlüssel (26 Zeichen), den du mit der Adresse weitergibst. Dein Freund trägt beides in Dateien unter „Eigener Hub …“ ein. Du siehst nichts von seinen Dateien – der Hub reicht seine verschlüsselten Daten weiter. „--limit <GB pro Tag>“ begrenzt, was für diesen Schlüssel pro Tag weitergereicht wird; „friend list home“ zeigt, wem die Schlüssel gehören, „friend remove home Anna“ nimmt einen Schlüssel zurück (Geräte, die in dem Moment verbunden sind, bleiben es, bis sie sich neu verbinden).',
							code: 'in-browser-hub friend add home Anna --limit 5',
							tip: 'Ein Freund kann den Schlüssel weitergeben. Setz eine Grenze und nimm den Schlüssel zurück, wenn er nicht mehr gebraucht wird.'
						},
						nginx: {
							title: 'Hinter nginx betreiben',
							text: 'Läuft auf dem Rechner schon ein Webserver mit Zertifikat, lass ihn den Hostnamen des Hubs weiterreichen. Starte den Hub mit „in-browser-hub listen home --host hub.example.org --port 8480 --behind-proxy“ und gib nginx einen Server wie diesen (Hostname, Zertifikatspfade und Port sind deine). nginx setzt „X-Real-IP“ selbst und ersetzt, was ein Besucher mitschickt – der Hub braucht es, um Besucher auseinanderzuhalten; die langen Wartezeiten und das abgeschaltete Puffern sind für die Verbindungen, die offen bleiben. Wähle danach in Dateien „Prüfen“.',
							code: 'map $http_upgrade $connection_upgrade {\n    default upgrade;\n    \'\'      close;\n}\n\nserver {\n    listen 443 ssl;\n    listen [::]:443 ssl;\n    server_name hub.example.org;\n\n    ssl_certificate     /etc/letsencrypt/live/hub.example.org/fullchain.pem;\n    ssl_certificate_key /etc/letsencrypt/live/hub.example.org/privkey.pem;\n\n    location / {\n        proxy_pass http://127.0.0.1:8480;\n        proxy_http_version 1.1;\n        proxy_set_header Upgrade    $http_upgrade;\n        proxy_set_header Connection $connection_upgrade;\n        proxy_set_header Host       $host;\n        proxy_set_header X-Real-IP  $remote_addr;\n        proxy_read_timeout 1h;\n        proxy_send_timeout 1h;\n        proxy_buffering off;\n    }\n}'
						},
						local: {
							title: 'Ein Hub im Heimnetz',
							text: 'Eine Seite aus dem Internet, die sich mit einem Gerät in deinem eigenen Netz verbindet, braucht in aktuellen Browsern deine Erlaubnis: Chrome, Edge und Firefox fragen beim ersten Verbinden, ob in-browser Geräte im lokalen Netzwerk erreichen darf. Erlaube es – ohne das gilt der Hub als nicht erreichbar. Bei einer Adresse, die über das Internet zum Hub führt, kommt keine Frage.'
						},
						trouble: {
							title: 'Wenn der Hub nicht erreichbar ist',
							text: 'Dateien und das Sync-Symbol sagen dann, dass der Hub, an dem sich deine Geräte treffen, nicht erreichbar ist, und nichts synchronisiert – einen zweiten Weg gibt es nicht. Prüfe, ob der Hub läuft („in-browser-hub status“), ob der Port offen ist, ob das Zertifikat für den Namen gilt, und „hub.log“ im Ordner der Instanz: Es nennt beim Start seinen Treffpunkt.'
						}
					}
				},
				jobs: {
					title: 'Außer dem Sync: Feeds und Wetter',
					items: {
						what: {
							title: 'Was er für dich abholt',
							text: 'Viele Nachrichten-Feeds kann eine Webseite nicht lesen: Ihr Server erlaubt es nicht. Der Hub holt die Feeds deiner Startseite für dich ab – im Abstand, den du im Feed-Widget wählst, auch wenn kein Browser offen ist – und die Einträge kommen mit dem Sync auf deine Geräte. Außerdem holt er das Wetter deiner Wetter-Widgets bei Open-Meteo ab – das kann der Browser selbst, solange die Startseite offen ist, der Hub hält es aktuell, wenn keiner offen ist. Sonst tut er nichts im Web und holt nur, worum eins deiner Geräte gebeten hat; Gäste einer Freigabe können ihn nicht bitten.',
							link: { href: '/help/start#feeds', label: 'Feeds auf der Startseite' }
						},
						servers: {
							title: 'Welche Server er erreicht',
							text: 'Nur die Adressen deiner Feeds und Open-Meteo (für die Orte deiner Wetter-Widgets, auf etwa 1 km gerundet), nur über https, ohne Cookies. Er verbindet sich nie mit einer Adresse in deinem Heimnetz oder auf dem Rechner selbst, auch nicht, wenn ein Feed-Server dorthin weiterleitet. Der Feed-Server sieht die öffentliche IP-Adresse des Netzes, in dem der Hub läuft.'
						},
						older: {
							title: 'Ein älterer Hub',
							text: 'Ein Hub von vor dieser Funktion synchronisiert weiter und lässt Feeds und Wetter in Ruhe (das Wetter holt dann der Browser selbst); er bekommt die Funktion mit seinem nächsten Update (innerhalb einer Stunde). Bis dahin sagt die Startseite „Dein Hub braucht ein Update, um Feeds abzuholen.“'
						}
					}
				},
				outside: {
					title: 'Netzwerk',
					items: {
						why: {
							title: 'Nichts zu öffnen',
							text: 'Der Hub erreicht deine Geräte über den Treffpunkt, aus jedem Netz, das die Website erreicht. Er braucht keinen offenen Port, keine Weiterleitung im Router und keine Firewall-Regel – außer du machst ihn selbst zum Treffpunkt: Dann muss genau der eine Port seines Webservers erreichbar sein, den du selbst öffnest. Eine Portweiterleitung, die du für eine frühere Version im Router eingerichtet hast, kann weg; die Firewall-Regel „in-browser hub“ einer früheren Version wird nicht mehr genutzt – „in-browser-hub remove“ nimmt sie mit dem Hub weg.'
						},
						debug: {
							title: 'Die Ursache finden',
							text: 'Setz IN_BROWSER_DEBUG=1 in der Umgebung des Dienstes (Linux: „systemctl --user edit in-browser-hub@home“, dann „Environment=IN_BROWSER_DEBUG=1“ unter „[Service]“): Das Protokoll sagt dann mehr über die Verbindung und den Abgleich.'
						}
					}
				},
				security: {
					title: 'Updates und Sicherheit',
					items: {
						updates: {
							title: 'Updates',
							text: 'Der Starter sucht jede Stunde nach einer neuen Version, und sofort, wenn ein anderes Gerät eine neuere nutzt. Er wartet, bis ein laufendes Synchronisieren fertig ist. Stürzt eine neue Version immer wieder ab, geht er zur vorigen zurück und überspringt die fehlerhafte.'
						},
						signed: {
							title: 'Signiert',
							text: 'Eine Version wird nur mit gültiger Signatur des Release-Schlüssels übernommen, jede Datei nur mit ihrer signierten Prüfsumme. Wer allein die Website kontrolliert, kann keinen Code auf deinem Rechner ausführen – und auch keine alte Version zurückbringen: Der Hub übernimmt nie eine, die vor seiner jetzigen gebaut wurde. Dem Installer selbst vertraust du beim ersten Mal, wie jedem Installer, den du herunterlädst.'
						},
						sandbox: {
							title: 'Abgeschottet',
							text: 'Das Sync-Programm läuft im Berechtigungsmodell von Node: Es darf nur seine eigenen Daten und den synchronisierten Ordner lesen und schreiben (und die Zertifikatsdateien seines Webservers lesen, wenn es einen hat), dazu das Netz nutzen. Was auch immer eines deiner Geräte anfragt, es erreicht nichts außerhalb des synchronisierten Ordners – auch nicht über Verknüpfungen darin, die woandershin führen – und nichts in einem Ordner, den du mit „--exclude“ ausgelassen hast. Eine Datei, nach der weniger als 512 MB auf dem Datenträger des synchronisierten Ordners frei blieben, wird abgelehnt, damit der Rechner nie vollläuft.'
						},
						meeting: {
							title: 'Nur deine Geräte',
							text: 'Der Hub ist ein Gerät wie deine anderen: Er kommt nur mit einem Einmalschlüssel dazu, und die Geräte prüfen sich gegenseitig mit ihren eigenen Schlüsseln. Was über den Treffpunkt geht, ist mit Schlüsseln verschlüsselt, die nur die beiden Geräte haben – niemand dazwischen kann mitlesen.'
						},
						unencrypted: {
							title: 'Dateien auf der Festplatte',
							text: 'Die Dateien liegen unverschlüsselt im Ordner, wie jede andere Datei auf diesem Rechner.',
							tip: 'Auf einem Laptop oder einem Rechner, an den andere herankommen, schalte die Festplattenverschlüsselung deines Systems ein – oder leg Vertrauliches in einen verschlüsselten Ordner: Der Hub bekommt nur seine verschlüsselte Form.',
							link: { href: '/help/connected#encrypted', label: 'Verschlüsselte Ordner' }
						}
					}
				}
			}
		},

		settings: {
			title: 'Einstellungen',
			summary: 'Dein Name, wie lange der Papierkorb aufbewahrt, wohin Screenshots kommen – für all deine Geräte',
			topics: {
				open: {
					title: 'Einstellungen öffnen',
					items: {
						where: {
							title: 'Das Zahnrad oben rechts',
							text: 'Jedes Tool und die Seite mit allen Tools haben ein Zahnrad am rechten Ende der oberen Leiste. Es öffnet „Einstellungen“: links die Kategorien, rechts die Einstellungen der gewählten; am Handy erst die Kategorien, dann die gewählte als eigene Seite (der Pfeil führt zurück). Manche Stellen öffnen direkt eine Kategorie, z. B. „Ändern“ neben deinem Namen in den Kommentaren des PDF-Editors.'
						},
						saved: {
							title: 'Sofort gespeichert, auf allen Geräten',
							text: 'Es gibt kein „OK“: Jede Änderung gilt sofort. Die Einstellungen liegen bei deinen Dateien und werden wie sie synchronisiert – mit deinen anderen Geräten, dem synchronisierten Ordner auf deinem Rechner und einem Hub. Nur das Erscheinungsbild (hell, dunkel) wählst du je Gerät, mit dem Schalter neben dem Zahnrad.',
							link: { href: '/help/sync', label: 'So funktioniert das Synchronisieren' }
						}
					}
				},
				profile: {
					title: 'Profil',
					items: {
						name: {
							title: 'Dein Name',
							text: 'Wo ein Tool einen Namen einträgt, nimmt es diesen – zum Beispiel als Autor deiner Kommentare und Antworten im PDF-Editor, den andere auch in Acrobat oder PDF-XChange sehen. Leer: Es wird kein Name eingetragen.',
							tip: 'Nimm den Namen, unter dem dich die Leute kennen, für die du Dateien freigibst – bei der Arbeit z. B. deinen vollen Namen.'
						}
					}
				},
				trash: {
					title: 'Papierkorb',
					items: {
						days: {
							title: 'Gelöschtes endgültig entfernen nach',
							text: 'Wie lange Gelöschtes im Papierkorb bleibt, bevor es von selbst entfernt wird – auf jedem Gerät und auf einem Hub.',
							options: {
								d7: { label: '7 Tagen', text: 'Gibt Platz bald frei; ein Versehen musst du innerhalb einer Woche bemerken.' },
								d30: { label: '30 Tagen (Standard)', text: 'Genug Zeit, ein Versehen zu bemerken, ohne den Speicher lange zu füllen.' },
								d90: { label: '90 Tagen', text: 'Für Dokumente, die du selten anschaust; gelöschte Medien belegen lange Platz.' },
								never: { label: 'Nie', text: 'Nichts wird von selbst entfernt – du leerst den Papierkorb selbst (Dateien → „Papierkorb“).' }
							},
							tip: 'Bleib bei 30 Tagen. Nimm 7 Tage, wenn der Speicher knapp wird (große Aufnahmen), 90 Tage oder „Nie“, wenn du mit Dokumenten arbeitest, die du nur ab und zu ansiehst.'
						}
					}
				},
				folders: {
					title: 'Ordner',
					items: {
						screenshots: {
							title: 'Ordner für Screenshots',
							text: 'Wo ein Werkzeug einen neuen Screenshot ohne Nachfrage ablegt – heute Bildschirmaufnahme, wenn du in seiner Übersicht ein Bild einfügst. „Wählen …“ öffnet die Ordnerauswahl; der Ordner wird angelegt, sobald er gebraucht wird. Standard: „Screenshots“ ganz oben in „Meine Dateien“.',
							tip: 'Behalte den Standard, wenn du Screenshots selten wieder ansiehst. Wähle einen Ordner, der mit deinem Rechner synchronisiert wird, wenn du sie auch dort finden willst.',
							link: { href: '/help/screen-capture', label: 'Bildschirmaufnahme' }
						}
					}
				},
				sync: {
					title: 'Synchronisieren',
					items: {
						askAbove: {
							title: 'Vor dem Synchronisieren neuer Ordner fragen ab',
							text: 'Ein neuer Ordner, der auf ein Gerät käme und mindestens so groß ist, wartet auf deine Bestätigung – wenn ein Gerät zu synchronisieren beginnt und später, sobald so ein Ordner auftaucht. Ein Ordner, der nicht in den freien Speicher des Browsers passt, wartet immer, egal was du hier wählst.',
							options: {
								mb100: { label: '100 MB', text: 'Fragt oft – für Telefone mit wenig Platz.' },
								gb1: { label: '1 GB (Standard)', text: 'Dokumente und Fotos fließen frei; Aufnahmen und Archive warten.' },
								gb10: { label: '10 GB', text: 'Nur sehr große Ordner warten.' },
								never: { label: 'Nie fragen', text: 'Jeder neue Ordner kommt sofort, solange er passt.' }
							},
							tip: 'Bleib bei 1 GB. Nimm 100 MB, wenn eines deiner Geräte ein oft volles Telefon ist, „Nie fragen“, wenn alle deine Geräte viel Platz haben.',
							link: { href: '/help/sync', label: 'Synchronisieren zwischen deinen Geräten' }
						}
					}
				}
			}
		},
		install: {
			title: 'Installieren, offline und Browser',
			summary: 'Nutze in-browser wie eine App, ohne Internet, in dem Browser, den du hast',
			topics: {
				install: {
					title: 'Als App installieren',
					items: {
						how: {
							title: 'So geht’s',
							text: 'Bietet dein Browser es an, fügst du in-browser wie ein Programm hinzu: in Chrome und Edge am Rechner über das Installieren-Symbol in der Adresszeile, unter Android über „App installieren“ im Browsermenü, auf iPhone und iPad über „Teilen“ → „Zum Home-Bildschirm“, in Safari am Mac über „Ablage“ → „Zum Dock hinzufügen“. Die App öffnet sich dann in einem eigenen Fenster.'
						},
						which: {
							title: 'Die ganze Suite oder ein Tool',
							text: 'Installierst du von der Seite mit allen Tools aus, bekommst du in-browser mit allen Tools. Jedes Tool lässt sich auch einzeln installieren – dann öffnet es direkt dieses Tool.',
							tip: 'Installiere die ganze Suite: Nur die App „in-browser“ erscheint im Teilen-Menü und unter „Öffnen mit“ deines Geräts. Die App eines einzelnen Tools nicht.'
						},
						links: {
							title: 'Links zu anderen Seiten',
							text: 'Ein Link aus der installierten App zu einer anderen Seite (ein Feed-Eintrag oder ein Link auf der Startseite, eine Suche) öffnet sich am Rechner in einem neuen Tab deines Browsers. Unter Android öffnet er sich in einer Ansicht über der App – so zeigt Android andere Seiten aus einer App: „In Chrome öffnen“ (oder in deinem Browser) im ⋮-Menü der Ansicht holt die Seite in den Browser, die Zurück-Taste führt zur App zurück.'
						}
					}
				},
				system: {
					title: 'Mit den anderen Apps deines Geräts',
					items: {
						share: {
							title: 'An in-browser teilen',
							text: 'Unter Android erscheint die installierte App „in-browser“ im Teilen-Menü anderer Apps. Teilst du eine PDF, öffnet sie sich im PDF-Editor, eine Textdatei oder einen Text im Texteditor; eine Sicherung oder Playlist von JW Library wird in JWL-Dateien abgelegt, ohne geöffnet zu werden; andere Dateien landen in Dateien. Bevor etwas abgelegt wird, wählst du, wo – die Datei wird in deine Dateien kopiert, nichts wird hochgeladen.',
							options: {
								where: { label: 'Wo es geht', text: 'Chrome und Samsung Internet unter Android, mit installiertem in-browser. Nicht auf iPhone und iPad – dort speicherst du die Datei und lädst sie in Dateien hoch.' }
							}
						},
						openWith: {
							title: 'Mit in-browser öffnen',
							text: 'Am Computer öffnet „Öffnen mit“ → „in-browser“ PDFs im PDF-Editor und Textdateien im Texteditor – auch aus der Download-Leiste des Browsers und als Standard-App, wenn du es so einstellst. Eine PDF wird zuerst in deine Dateien kopiert (du wählst, wohin), ein Text öffnet sich als neuer Text, den du speicherst, wo du willst. Eine Sicherung oder Playlist von JW Library wird in deine Dateien kopiert und steht dann in JWL-Dateien, geöffnet wird sie nicht. Die Datei auf deinem Computer bleibt, wie sie ist.',
							options: {
								where: { label: 'Wo es geht', text: 'Chrome und Edge am Computer, mit installiertem in-browser. Beim ersten Mal fragt der Browser, ob in-browser solche Dateien öffnen darf.' }
							}
						},
						send: {
							title: 'An eine andere App senden',
							text: '„Senden …“ im Tab „Datei“ von PDF-Editor und Texteditor, in Dateien (Tab „Freigeben“, das Menü von Dateien) und in „Exportieren …“ des PDF-Editors gibt Dateien an eine andere App deines Geräts – Mail, einen Messenger, JW Library. Anders als „Freigeben …“, das eine Datei für einen Gast in seinem Browser öffnet, bekommt die App eine Kopie.',
							options: {
								where: { label: 'Wo es geht', text: 'Auf Handys und Tablets, unter Windows und auf dem Mac. Jeder Browser sendet nur die Arten, die er zulässt – Chrome z. B. Bilder, Videos, Ton, PDFs und reinen Text, aber keine Playlists; dafür bleibt „Senden …“ ausgegraut.' }
							},
							tip: 'Nach einem längeren Export zählt der Browser deinen Klick nicht mehr: Eine Meldung „… bereit zum Senden“ bietet dann „Senden“ an.'
						}
					}
				},
				offline: {
					title: 'Offline und Updates',
					items: {
						offline: {
							title: 'Ohne Internet',
							text: 'Nach dem ersten Besuch starten in-browser und seine Tools auch ohne Internetverbindung – installiert oder nicht. Deine Dateien sind ohnehin auf dem Gerät. Nur das Synchronisieren zwischen Geräten braucht ein Netz.'
						},
						updates: {
							title: 'Neue Versionen',
							text: 'Eine neue Version kündigt „Eine neue Version ist verfügbar.“ an – „Neu laden“ übernimmt sie, mit „Später“ arbeitest du mit der aktuellen weiter. Sie wird nie ungefragt übernommen, eine laufende Aufnahme oder ungesicherte Eingabe ist also sicher.'
						}
					}
				},
				browsers: {
					title: 'Browser',
					items: {
						supported: {
							title: 'Unterstützte Browser',
							text: 'Die jeweils letzten zwei Versionen von Chrome, Edge, Firefox und Samsung Internet sowie die letzten zwei Hauptversionen von Safari – am Rechner, auf Telefon und Tablet. Auf iPhone und iPad nutzen alle Browser die Technik von Safari.',
							tip: 'Halte deinen Browser aktuell. In einem älteren können einzelne Funktionen fehlen; die Tools sagen es dann.'
						},
						differences: {
							title: 'Was sich unterscheidet',
							text: 'Manche Funktionen brauchen, was nicht jeder Browser hat. Die Tools blenden aus, was deinem fehlt, oder erklären es.',
							options: {
								folder: { label: 'Ordner auf deinem Rechner', text: 'Nur Chrome und Edge am Rechner.' },
								screen: { label: 'Bildschirmaufnahme', text: 'Nur am Rechner; Systemton und Installieren nicht in Firefox.' },
								sync: { label: 'Synchronisieren zwischen Geräten', text: 'Alle unterstützten Browser; auf dem Telefon nur, solange die Seite im Vordergrund ist.' }
							}
						},
						language: {
							title: 'Sprache',
							text: 'in-browser folgt der Sprache deines Browsers: Deutsch oder Englisch, sonst Englisch.'
						}
					}
				},
				privacy: {
					title: 'Datenschutz',
					items: {
						nothing: {
							title: 'Kein Konto, kein Tracking',
							text: 'Es gibt kein Konto, keine Cookies, keine Statistik und keine Werbung. Die Website liefert nur das Programm aus; alles andere passiert auf deinem Gerät.',
							link: { href: '/data-protection', label: 'Wer was sieht' }
						},
						encrypted: {
							title: 'Verschlüsselte Ordner',
							text: 'Dateien öffnet verschlüsselte Ordner von gocryptfs und Cryptomator – und legt neue an – direkt im Browser: Nichts Entschlüsseltes wird gespeichert, und auf einem Rechner öffnen sie sich auch mit diesen Programmen.',
							link: { href: '/help/connected#encrypted', label: 'Verschlüsselte Ordner' }
						},
						open: {
							title: 'Open Source',
							text: 'Der Quellcode von in-browser ist öffentlich unter der MIT-Lizenz – jeder kann nachprüfen, was er tut.'
						}
					}
				}
			}
		}
	}
};

export default help;
