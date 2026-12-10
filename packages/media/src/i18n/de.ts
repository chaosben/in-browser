import type en from './en.js';

// Deutsche Texte der Medien-Bausteine (Struktur aus `en.ts`).

const de: typeof en = {
	play: 'Abspielen',
	pause: 'Pause',
	previous: 'Zurück',
	next: 'Weiter',
	shuffle: 'Zufällige Reihenfolge',
	repeat: { off: 'Wiederholen: aus', all: 'Wiederholen: alle', one: 'Wiederholen: dieses' },
	volume: 'Lautstärke',
	mute: 'Stumm',
	unmute: 'Ton an',
	position: 'Position',
	fullscreen: 'Vollbild',
	exitFullscreen: 'Vollbild verlassen',
	tapFullscreen: 'Vollbild – hier klicken',
	counter: (index, count) => `${index} / ${count}`,
	cannotPlay: (name) => `Dieser Browser kann „${name}“ nicht abspielen.`,
	empty: 'Hier sind keine Bilder, Videos oder Musik.',
	missing: 'Dieser Ordner oder diese Datei ist nicht mehr da.',
	upNext: 'Als Nächstes',
	picture: 'Bild',
	video: 'Video',
	music: 'Musik'
};

export default de;
