// English texts of the media components. This file defines the structure; `de.ts` must have the same keys.

const en = {
	play: 'Play',
	pause: 'Pause',
	previous: 'Previous',
	next: 'Next',
	shuffle: 'Shuffle',
	repeat: { off: 'Repeat: off', all: 'Repeat: all', one: 'Repeat: this one' },
	volume: 'Volume',
	mute: 'Mute',
	unmute: 'Sound on',
	position: 'Position',
	fullscreen: 'Full screen',
	exitFullscreen: 'Leave full screen',
	/** Shown big when a remote control asked for full screen (the browser needs a click on this device) */
	tapFullscreen: 'Full screen – click here',
	counter: (index: number, count: number) => `${index} / ${count}`,
	cannotPlay: (name: string) => `This browser can't play “${name}”.`,
	empty: 'There are no pictures, videos or music here.',
	missing: 'This folder or file is gone.',
	upNext: 'Next',
	picture: 'Picture',
	video: 'Video',
	music: 'Music'
};

export default en;
