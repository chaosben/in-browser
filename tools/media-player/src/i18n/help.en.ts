// Help texts of the Media Player (English leads; `help.de.ts` must have the same keys): the help window of the tool
// and the page `/help/media-player`. Describe what users see and do.

import type { HelpContent } from '@in-browser/brand/help.js';

const help = {
	start: {
		title: 'Opening',
		items: {
			what: {
				title: 'What the Media Player is for',
				text: 'It plays the pictures, videos and music of your files: a whole folder, a playlist or a single file. Pictures run as a slideshow, videos and music one after the other. Everything stays in this browser – nothing is uploaded. The overview lists what you played recently; “Open folder …” plays a folder, “Open file …” a picture, video, piece of music or playlist, “New playlist …” makes an empty playlist to fill.',
				options: {
					folder: { label: 'A folder', text: 'Everything in it that can be played, sorted by name (“2” before “10”); folders inside it are left out. Files added to the folder later join the list by themselves.' },
					file: { label: 'A single file', text: 'It plays first; “Next” and “Previous” then go through the other media of its folder.' },
					playlist: { label: 'A playlist', text: 'The entries in the order the playlist names them (below).' }
				}
			},
			files: {
				title: 'From Files',
				text: 'In Files a double-click on a video, a piece of music or a playlist opens it here. Pictures keep their preview in Files; to play them here, choose “Open with Media Player” in their menu.'
			},
			formats: {
				title: 'What plays',
				text: 'Pictures (JPEG, PNG, WebP, GIF, AVIF, SVG …), videos and music in the formats your browser plays – MP4, WebM, MP3, M4A, Ogg, Opus, FLAC and WAV nearly everywhere. A file the browser can’t play shows a sentence in the picture, and after 3 seconds the next entry comes. A video from a folder on another device plays while it loads: only the part you watch is fetched.'
			}
		}
	},
	play: {
		title: 'Playing',
		items: {
			controls: {
				title: 'The controls',
				text: 'Below the picture: the position bar (click or drag to jump), the time, “Shuffle”, “Repeat”, “Previous”, play or pause, “Next”, the volume and “Full screen”. The tab “Play” has the same commands. “Previous” goes back to the start of a video or piece of music when more than 3 seconds of it have played, else to the entry before. The side panel “Playlist” lists the entries – a folder’s too –; a double click plays one (a tap on a touch screen), the field above them finds entries by name.',
				keys: [['Space'], ['←'], ['→'], ['Page Up'], ['Page Down'], ['F']]
			},
			order: {
				title: 'Shuffle and repeat',
				text: '“Shuffle” plays the entries in a random order, each once. “Repeat” chooses what happens at the end:',
				options: {
					off: { label: '“Off” (default)', text: 'The last entry ends it.' },
					all: { label: '“All”', text: 'After the last entry the first comes again.' },
					one: { label: '“This one”', text: 'The current entry starts over and over – a picture stays.' }
				}
			},
			seconds: {
				title: 'Picture duration',
				text: '“Picture duration” on the tab “Play” says how long each picture stays: 5 seconds by default, from 1 to 600. A playlist can give a picture a duration of its own. Videos and music always play to their end. The setting is kept on this device.'
			},
			background: {
				title: 'Music in the background and on the lock screen',
				text: 'Playing ends when you leave the page – going to another tool or the overview in the same tab stops it. Where the browser allows it, what plays shows on the lock screen of a phone, and the media keys of a keyboard work: play, pause, previous and next.',
				tip: 'For music while you work in other tools, keep the Media Player in a tab of its own and work in another tab.'
			}
		}
	},
	playlists: {
		title: 'Playlists',
		items: {
			format: {
				title: 'The format',
				text: 'A playlist is a text file .m3u8 (or .m3u) – a line per entry, with its place relative to the playlist (“Holiday/beach.jpg”, “../Music/song.mp3”). Many players read it. Lines it doesn’t understand – web addresses, other players’ notes – stay in the file as they are and are left out when playing; entries outside your files show faint in the panel “Playlist”, but don’t play.'
			},
			make: {
				title: 'Making and changing a playlist',
				text: '“New playlist …” asks where to keep it. The tab “Playlist” changes the list that plays: “Add files …” puts pictures, videos or music behind the selected entry (else at the end), “Remove from the playlist” (Del) takes the selected entries out – the files themselves stay – and “Move up” and “Move down” change the order. Select in the panel “Playlist”: a click, Ctrl+click and Shift+click for several, Ctrl+A all; on a touch screen a long press starts selecting. Every change can be undone (Ctrl+Z, Ctrl+Y). A playlist file saves each change by itself; with a folder or a single file open the changes hold for this playing only – nothing is written, and “Save as playlist …” keeps the list.',
				keys: [['Del'], ['Ctrl', 'A'], ['Ctrl', 'Z'], ['Ctrl', 'Y']]
			},
			save: {
				title: '“Save as playlist …”',
				text: 'On the tab “File”: keeps what is playing – a folder too – as a new playlist in the order shown. Then change it as you like, without touching the folder.'
			}
		}
	},
	fullscreen: {
		title: 'Full screen and presenting',
		items: {
			show: {
				title: 'Full screen',
				text: '“Full screen” (F, or a double-click on the picture) shows only the picture or video, on black and as large as it fits without cutting anything off. Controls and pointer disappear after 2 seconds without moving and come back with the mouse, a tap or a key. Pictures fade into each other in half a second (not when your system asks for less motion). The screen stays on while it plays. Esc ends the full screen.',
				keys: [['Space'], ['←'], ['→'], ['Page Up'], ['Page Down'], ['Esc']]
			},
			touch: {
				title: 'On a phone or tablet',
				text: 'In full screen a tap on the left third goes back, on the right third on, in the middle the controls show.'
			},
			counter: {
				title: 'Position',
				text: '“Position in full screen” on the tab “View” shows “3 / 12” quietly in a corner, so you know where you are. Kept on this device.'
			},
			present: {
				title: 'A slideshow for a talk',
				text: 'Put your pictures and videos in a playlist in the order you need, open it and choose “Full screen”. Most presentation clickers send Page Up and Page Down and work as they are. For slides with text, steps and notes use the PDF Editor.',
				tip: 'Set “Picture duration” high (e.g. 600 seconds) and pause, so each picture stays until you go on.',
				link: { href: '/help/pdf-editor#present', label: 'Presenting a PDF' }
			},
			tv: {
				title: 'On a TV',
				text: 'Connect the computer to the TV or projector like a second screen and drag the window there. In Chrome and Edge, “Cast …” in the browser’s menu shows the tab on a TV with Chromecast; choose “Full screen” then.'
			}
		}
	},
	remote: {
		title: 'Remote control',
		items: {
			how: {
				title: 'Steering from your phone',
				text: 'While the Media Player plays, your other devices – and a guest of a share with the folder – get the message “… plays …” in every in-browser tool, with “Remote control”. It opens the remote control: the current picture large, the next one small, video and music by name and time, “Previous”, play or pause, “Next”, the position bar, “Shuffle”, “Repeat”, “Full screen” and the list of entries – a tap plays one. With a phone held upright it is one column; on a tablet or a wide window the pictures stand left and the list right. While the remote control is connected, it alone steers: keys and clicks at the player wait, so nothing pressed there by mistake changes the show. “End remote control” only leaves – the player plays on and takes its own keys again.',
				link: { href: '/help/connected#share', label: 'Sharing with a guest' }
			},
			copy: {
				title: 'Pictures on the remote control',
				text: 'The remote control shows its own copy of the pictures: only which entry plays travels between the devices, never a picture. If the folder isn’t on the phone yet, or is there in another version, the remote control says “Not on this device yet” and, after 15 seconds, what helps. Entries of a playlist outside its folder show by name only.',
				tip: 'Sync the folder with the phone (or share it with the guest) before the talk, so the pictures are there.'
			},
			fullscreen: {
				title: 'Full screen from the remote control',
				text: 'A browser goes to full screen only after a click on it. So “Full screen” on the remote control shows a large button “Full screen” on the player – one tap there, and the remote control steers from then on.'
			},
			network: {
				title: 'When it doesn’t connect',
				text: 'Both devices need a direct connection (or your hub between them). If the remote control says after 20 seconds that the player doesn’t answer, the network is strict (at work, in a hotel): start the phone’s hotspot and connect the computer to it, or use the same Wi-Fi.',
				link: { href: '/help/sync', label: 'How devices connect' }
			}
		}
	}
} satisfies HelpContent;

export default help;
