// Help texts of Screen Capture (English leads; `help.de.ts` must have the same keys): the help window of the tool
// and the page `/help/screen-capture`. Describe what users see and do: what each option means, what it costs and
// how to decide.

import type { HelpContent } from '@in-browser/brand/help.js';

const help = {
	start: {
		title: 'Getting started',
		items: {
			layout: {
				title: 'Layout',
				text: 'At the top the ribbon with all commands in tabs: “File” (group “Project”: “Save as …”, “Share …” – the project for a guest, see the help page on sharing –, “Show in Files”, “Export”; group “Picture”: “Copy picture”, “Save picture”), “Home” (playback, cutting, clipboard, selection), “Insert” (recording, media, annotations, text, icon and barcode, zoom, library), “Canvas” (canvas size, fit canvas to clip, background), “View” (timeline, timeline zoom, panels); with a selection the tabs “Properties” (the settings of the selected element), “Text box” (a text or speech bubble), “Arrange” and “Clip” appear after them, and the ribbon switches to one by itself – to the one you used last – and back when the selection ends. The editor opens on “Home”; undo and redo sit left of the tabs. The top bar above only shows the project’s name. Left: the panels with everything you add (media, library, icons, annotations, text, zoom) – the icons on the narrow bar open and close them. Middle: the preview, below it the timeline. Size, playhead time and a running import are shown in the footer.'
			},
			ribbon: {
				title: 'Ribbon',
				text: 'Commands that can’t act right now stay in their place, grayed out. Buttons with a small arrow open choices (“Hold frame” its length, “Delete” deleting with a gap, “Shapes” the four shapes). The menu at the right end of the ribbon switches its display – for every in-browser tool on this device – and the arrow next to it collapses the ribbon to its tabs, in this tool only (a click on a tab then opens its commands over the editor; also a double click on a tab or Ctrl+F1); Alt or F10 show a letter for every tab and command.',
				options: {
					classic: { label: 'Classic (default on a computer)', text: 'Commands in three rows with their names, in groups with a name each. Easiest to find things, takes about 130 pixels of height.' },
					simplified: { label: 'Simplified', text: 'One compact row – more room for preview and timeline.' },
					minimal: { label: 'Minimal (default on phones and tablets)', text: 'One row of icons without text; hold the pointer over an icon – or press and hold it – to see its name. Least height with every command in reach.' }
				},
				tip: 'On a small screen “Simplified” or “Minimal” leave the preview more height, the collapsed ribbon the most; most actions also have a key or are in the context menu.',
				keys: [['Ctrl', 'F1'], ['Alt'], ['F10']]
			},
			panels: {
				title: 'Panels',
				text: 'The bar on the far left opens one panel at a time: “Media”, “Library”, “Icons”, “Annotations”, “Text”, “Zoom”; a second click or the × closes it. Drag its right edge to make it wider. The same commands are in the “View” tab under “Panels”. Which panel is open and its width are remembered.'
			},
			saving: {
				title: 'Saving',
				text: 'Every change is saved automatically; the icon at the bottom left shows whether everything is saved. Nothing is uploaded. A project is a file “Name.screencapture” in the browser storage that all in-browser tools share. When you start a project (recording, import, empty project), you choose its folder and name; the dialog starts in the folder you used last (if it is gone, in the next folder above it). “Save as …” in the tab “File” makes a copy under a new name or in another folder – you then continue with the copy. Pick an existing project and click “Replace” to overwrite it (not while it is open in another tab). “Open …” on the start page opens any project. A project is named after its file: in Files you rename, move, copy, delete or download projects like other files. If the project is changed elsewhere (on another device, through sync) while you have no unsaved changes, you are asked whether to reload it (“Reload” / “Don’t reload”, optionally without asking again while it is open).',
				tip: 'Browser storage is tied to this browser and can be lost when site data is cleared. Keep a copy in a folder on your computer or on your other devices. A project open in one tab cannot be opened in a second one at the same time.',
				link: { href: '/help/storage', label: 'Where your files are kept' }
			},
			connected: {
				title: 'In a connected folder',
				text: 'When you start a project or use “Open …” or “Save as …”, the choice in front of the folder path switches between My files and the folders you connected in Files (“Connected”). A project there – recordings included – is saved right in that folder on your computer and takes no browser storage. The start page lists such projects once you have created or opened them here; it doesn’t search connected folders. After a restart the browser may ask again: the start page then shows “Allow access”, and so does a message when saving or opening fails; the save state shows an error until it works again. Folders shown with a cloud (opened live from your other devices) work the same way: videos play while they load, only what you watch is fetched.',
				tip: 'Long recordings go straight to the folder – handy when the browser storage is small. Allow access before you record: if the browser withdraws it during a recording, the recording stops being written.',
				link: { href: '/help/connected', label: 'Connected folders' }
			},
			storage: {
				title: 'Storage space',
				text: 'The overview lists your projects as cards: a click opens one; right-click, press and hold or the ⋯ button gives “Open”, “Show in Files” and “Delete” (also Del on a focused card). The footer of Files shows how much of the browser storage the in-browser tools use. Recordings and imported media are the largest part; deleting a project (on the start page or in Files) moves it to the trash, with “Undo” in the message; its space is freed when the trash is emptied.',
				link: { href: '/help/storage', label: 'Storage space and the folder on your computer' }
			},
			browser: {
				title: 'Browser',
				text: 'Works best in a current Chrome or Edge on a desktop computer. Firefox works with limits: no system audio, no sync with a folder on your computer, no installation. Depending on the system, the export then uses Opus and VP9 instead of AAC and H.264. Phones can’t record the screen.',
				link: { href: '/help/install', label: 'Supported browsers' }
			},
			install: {
				title: 'Install and offline',
				text: 'When your browser offers it (in Chrome and Edge an install icon in the address bar), you can add the app like a program. It then also starts without an internet connection. A new version is announced with a hint – it is never applied without asking, so a running recording is safe.',
				link: { href: '/help/install', label: 'Install and offline' }
			},
			undo: { title: 'Undo', text: 'Up to 100 changes can be undone and redone.', keys: [['Ctrl', 'Z'], ['Ctrl', 'Shift', 'Z'], ['Ctrl', 'Y']] }
		}
	},
	record: {
		title: 'Recording',
		items: {
			flow: {
				title: 'How a recording works',
				text: 'Choose the sources in the tabs, then “Choose screen or window”: the browser asks which screen, window or tab to share. The dialog then shows a preview of what you shared; “Start recording” starts the optional 3 second countdown – switch to the window you record in the meantime – and then the recording. “Pause” stops all sources together (pauses don’t count), “Stop” finishes – so does “Stop sharing” in the browser’s bar. “Discard” deletes the recording. Leaving the page while a recording runs would lose it, so in-browser asks first (“Discard the recording?”): “Stay” goes on recording, “Discard” leaves. Closing the tab or the browser can’t be asked about – stop the recording before.',
				tip: 'When you share a single window, the browser records only that window: its dialogs, menus and pop-ups are separate windows and are missing. If you need them, share the whole screen and crop the clip to the window afterwards (“Crop” in the tab “Clip”).'
			},
			screenQuality: {
				title: 'Screen – Quality',
				text: 'The screen is recorded at constant quality: still parts cost almost nothing and stay sharp, movement gets as much data as it needs. The file size therefore depends on the content.',
				options: {
					low: { label: 'Low', text: 'Smallest files; fine text and fine lines can get blurry.' },
					medium: { label: 'Medium', text: 'Good for large text and slides; small fonts lose some sharpness.' },
					high: { label: 'High (default)', text: 'Sharp text in normal screen work at moderate size.' },
					veryHigh: { label: 'Very high', text: 'Hardly any loss even with small fonts – files grow noticeably with a lot of movement.' }
				},
				tip: 'Take “High” for software demos and anything with text. Choose “Very high” if you use small fonts or plan to zoom in later. “Medium” or “Low” suit long recordings with little text, e.g. a talking head over slides.'
			},
			frameRate: {
				title: 'Screen – Frame rate',
				text: 'How many pictures per second are recorded.',
				options: {
					fps30: { label: '30 fps (default)', text: 'Smooth enough for clicking, typing and scrolling.' },
					fps60: { label: '60 fps', text: 'Smoother fast movement; about 1.5 times the data and more processor load.' }
				},
				tip: 'Stay at 30 for tutorials and presentations. Use 60 only for fast movement such as games or animations – and export with 60 fps as well, otherwise the advantage is lost.'
			},
			encoder: {
				title: 'Screen – Encoder',
				text: 'Which part of the computer compresses the video. The line below shows what is used (“Encoder: AV1 · Hardware”, for example); “Details” lists what your browser supports.',
				options: {
					auto: { label: 'Automatic – low processor load', text: 'Uses the graphics chip if possible. The computer stays responsive, even during long recordings.' },
					sharp: { label: 'Sharpest text – more processor load', text: 'Always compresses on the processor with a method made for screen content. Fine text stays sharpest, but the processor works harder.' }
				},
				tip: 'Keep “Automatic”. Switch to “Sharpest text” only if small text looks smeared and your computer has power to spare. If a warning says there is no hardware encoder, the processor is used anyway – then a lower quality or 30 fps relieves it.'
			},
			growWindow: {
				title: 'Window may get larger while recording',
				text: 'Only matters when you share a single window or tab. The recording has a fixed size from the start. If the window gets larger later, it is scaled down to fit – unless this option is on: then the recording reserves the full screen size, and the larger window stays sharp.',
				tip: 'Leave it off if you don’t resize the window while recording – it saves processor power. Turn it on if you enlarge the window during the recording. Where a smaller window sits in the picture is set later under “Window position” of the clip.'
			},
			cursor: {
				title: 'Record mouse pointer',
				text: 'Setting in the “Screen” tab, before you choose what to share. The preview then shows whether the pointer is in the picture.',
				options: {
					on: { label: 'On (default)', text: 'The pointer is recorded as you see it.' },
					off: {
						label: 'Off',
						text: 'The pointer is left out of the picture – works in Chrome and Edge for screens and windows. Other browsers ignore it; then the preview shows a warning. Shared tabs never contain the pointer.'
					}
				},
				tip: 'For calm tutorials, turn it off and mark the important clicks afterwards with the “Click” annotation. Leave it on if viewers need to follow where you point.'
			},
			estimate: {
				title: 'Size estimate',
				text: '“up to approx. … MB per minute” is an upper bound for the full screen with all chosen sources. Screen recordings with little movement are usually much smaller.'
			},
			systemAudio: {
				title: 'System audio',
				text: 'Records what your computer plays – videos, notification sounds, the other side of a call. The browser only offers it on Windows or when you share a browser tab; Firefox doesn’t at all. It ends up in the same clip as the picture.',
				tip: 'Also turn on audio sharing in the browser’s share dialog, otherwise no sound arrives. Leave the filters off here: they are made for speech and dull music and game audio.'
			},
			microphone: {
				title: 'Microphone',
				text: 'Your voice as its own clip with its own volume. Pick the device in the list – names only appear after you allowed access once. The level meter shows whether the microphone picks you up; speak normally and watch it move clearly without hitting the end all the time.'
			},
			filters: {
				title: 'Microphone filters',
				text: 'Processing by the browser before recording. It cannot be undone later.',
				options: {
					echo: { label: 'Echo cancellation', text: 'Removes the sound from your speakers that the microphone picks up again.' },
					noise: { label: 'Noise suppression', text: 'Reduces constant background noise like fans or traffic; voices can sound a little flatter.' },
					gain: { label: 'Automatic gain control', text: 'Evens out loud and quiet speech automatically; it also lifts background noise in pauses.' }
				},
				tip: 'With speakers: keep echo cancellation on. With a headset in a quiet room you can turn all three off for a more natural sound. Turn gain control off if your distance to the microphone stays the same and you prefer to set the level yourself.'
			},
			audioQuality: {
				title: 'Audio quality',
				text: 'Data rate for the microphone and the system audio, each on its own.',
				options: {
					kbps96: { label: '96 kbit/s', text: 'Enough for speech, smallest files.' },
					kbps128: { label: '128 kbit/s', text: 'Clear speech with reserve.' },
					kbps192: { label: '192 kbit/s (default)', text: 'Safe choice for speech and most audio.' },
					kbps256: { label: '256 kbit/s', text: 'For music where every detail matters.' }
				},
				tip: 'Audio is small compared to video – the default 192 is almost always right. Choose 256 only for music.'
			},
			webcam: {
				title: 'Webcam',
				text: 'Your camera as its own clip, recorded at 30 fps. Check the picture in the preview of the tab before you start.',
				options: {
					res720: { label: 'Resolution 720p (default)', text: 'Plenty for the small picture in the corner.' },
					res1080: { label: 'Resolution 1080p', text: 'Sharper when the webcam is shown large or full screen – files about twice as large.' }
				},
				tip: '720p is enough as long as the webcam is a small picture in the corner. Choose 1080p if you switch to the camera full screen. Keep “Very high” quality for the webcam: camera pictures are noisy and need more data than screen content.'
			},
			countdown: { title: '3 second countdown', text: 'Gives you time to switch to the window you record. Turn it off if you want to start immediately.' },
			preview: {
				title: 'Preview before the start',
				text: 'After choosing, your tab stays in front and shows the shared picture live, what you shared (whole screen, window or browser tab), its resolution and frame rate, whether system/tab audio is included, and the estimated file size per minute at this resolution. Webcam and microphone show their picture and level. Notes point out what to watch for: missing menus in a window, how the browser scales a shared tab, and the display scaling of your system. “Other source” lets you choose again, “Back” returns to the settings.',
				tip: 'Check the resolution: it decides the sharpness and the file size. If menus or dialogs belong in the video, choose “Other source” and share the whole screen – you can crop the clip to the window later. For a tab, set the page zoom (Ctrl +/−) so the text is large enough before you start.'
			},
			floating: {
				title: 'Floating controls window',
				text: 'In Chrome and Edge, with “Floating controls window” on (default), a small window opens when you click “Start recording”. It stays on top of all other windows, so you see the countdown, the recording time, “Pause” and “Stop” even while the recorded window is in front. The × hides it (it cannot be minimised); the recording goes on, and “Show controls” in the recording dialog brings it back.',
				tip: 'When you share a window or a tab, the small window is not in the video. When you share the whole screen, it is recorded too – hide it, move it to another screen, or turn the option off. Turn it off as well if the recording dialog stays visible anyway, e.g. on a second screen.'
			},
			result: {
				title: 'After recording',
				text: 'Screen, webcam and microphone become separate clips, linked to each other and appended at the end of the timeline: the webcam bottom right at a quarter of the width with rounded corners, the microphone on its own track. A click selects all of them; “Unlink” separates them.'
			}
		}
	},
	media: {
		title: 'Media & import',
		items: {
			import: {
				title: 'Import',
				text: '“Import from computer” or dropping files onto the editor puts them into the media bin – not into the timeline. “Import from Files” does the same with files from the shared browser storage (several at once with Ctrl or Shift); they are copied into the project, so the originals in Files stay as they are and deleting them there does not harm the project. Both are buttons in the “Media” panel and in the “Insert” tab. While a file is imported, its name and progress are shown in the footer. Videos: MP4, WebM, MOV, MKV. Audio: MP3, WAV, M4A, AAC, OGG, Opus, FLAC. Images: PNG, JPEG, WebP, GIF, SVG. Videos and audio are repackaged to MP4 without changing their quality.'
			},
			newProject: {
				title: 'New project from files',
				text: 'On the overview, “Import from computer”, “Import from Files” or dropping files creates a new project – after asking for its folder and name. Videos and audio become clips in the timeline; images follow the videos one after another, 3 s each, fitted into the canvas (e.g. for a slideshow), and are also in the media bin. The first video sets the canvas size; without a video, the first image does.'
			},
			screenshot: {
				title: 'Edit a screenshot',
				text: 'Take the screenshot with your operating system so that it lands in the clipboard, then press Ctrl + V on the overview: a new project is made of it right away, without asking – named “Screenshot” with date and time, the canvas as large as the picture, without a timeline (“View” → “Timeline” shows it). It goes into the folder named in the settings (“Folders” → “Folder for screenshots”, default “Screenshots”); the line below the buttons names it, “Change folder” opens the setting. In an open project Ctrl + V puts the picture into the media bin and at the playhead. Draw on it with arrows, frames, text, steps or blur, then hand it on with “Copy picture” or “Save picture” (tab “File”).',
				options: {
					windows: { label: 'Windows', text: 'Windows + Shift + S, then pick an area, a window or the whole screen – the picture is in the clipboard.' },
					mac: { label: 'macOS', text: 'Cmd + Ctrl + Shift + 4 for an area (Space then picks a window), Cmd + Ctrl + Shift + 3 for the whole screen – with Ctrl the picture goes into the clipboard instead of onto the desktop.' },
					linux: { label: 'Linux', text: 'The Print key opens the screenshot tool of GNOME or KDE; GNOME puts the picture into the clipboard by itself, in KDE choose “Copy to Clipboard”.' }
				},
				tip: 'For a quick note on a picture: paste, mark, “Copy picture”, paste it into the chat or e-mail. Keep the folder of screenshots apart from your projects, so they don’t mix; delete what you no longer need on the start page.',
				keys: [['Ctrl', 'V']],
				link: { href: '/help/settings#folders', label: 'Folder for screenshots' }
			},
			insert: {
				title: 'Insert',
				text: 'A click on an entry of the media bin selects it; Ctrl + click adds or removes one, Shift + click selects a range, Ctrl + A all of them (while the list has the focus). A double click, Enter or “Insert” in its menu (right click or ⋯) inserts them: a single image hangs at the mouse pointer in the preview, at most half the canvas size and never enlarged, and a click places it there at the playhead; several entries go to the playhead one after another, in front of everything there, images in the center. You can also drag an entry onto the timeline (at that time) or the preview.'
			},
			drop: {
				title: 'Drop onto the timeline',
				text: 'Files dropped directly onto the timeline are imported and inserted right there; dropped onto the preview, they start at the playhead.'
			},
			delete: {
				title: 'Delete media',
				text: '“Delete permanently” in the menu of an entry (or Del while the list has the focus) deletes the selected media files – only those no longer used in the timeline or the project library; otherwise it is grayed out. You are asked first, because it can’t be undone; if undo steps still use a file, those steps are lost.'
			},
			icons: {
				title: 'Icons',
				text: 'Each set offers a basic selection of about 230 icons that works offline. “Load all icons” fetches the whole set once; it then stays in the browser, works offline and can be filtered by style (and by category for Material). Search with English names. The icon is stored in the project, so it never depends on a set.',
				options: {
					material: { label: 'Material Symbols', text: 'About 16,000 icons (1.3 MB), styles from regular to outlined, rounded or sharp.' },
					tabler: { label: 'Tabler', text: 'About 6,000 icons (0.3 MB) with even, simple lines; outline or filled.' },
					phosphor: { label: 'Phosphor', text: 'About 9,000 icons (0.9 MB) in six weights from thin to bold, plus duotone.' }
				},
				tip: 'Material has the largest choice. Tabler looks calm and technical. Phosphor fits when you want a particular line weight or two-tone icons. Stick to one set per video for a consistent look.'
			}
		}
	},
	library: {
		title: 'Library',
		items: {
			save: {
				title: 'Save elements',
				text: 'Keep elements you have set up – a styled arrow, a speech bubble with text, a trimmed clip with its annotations – to insert them again. Select them and choose “Add to library …” in the context menu (right click) or the “Insert” tab, or drag them from the preview or the timeline onto a section of the open “Library” panel – as soon as you leave the preview or timeline, the element snaps back and hangs at the pointer as a picture with its name; the library sections show dashed frames and the one under the pointer lights up. Released elsewhere, nothing changes. With the library closed, hold the element over its icon on the left for a moment to open it. Give it a name and click the library it goes into – “This project” or “All projects”; Enter takes the one you chose last time. Saved are all selected elements with their settings, text, trimming, links and place in the picture; zoom segments are not.',
				options: {
					project: { label: 'This project', text: 'Stays with the project, also in its copies. Uses the project’s media directly, so media used there cannot be deleted from the media bin.' },
					global: { label: 'All projects', text: 'Available in every project, even after the original project is deleted. Media it uses is copied into the library – for clips the whole media file, not only the trimmed part, so it takes storage space.' }
				},
				tip: 'Save annotations, texts and logos for all projects – they hardly take any space. Keep trimmed clips in the project, unless it is something like an intro that belongs in every video.'
			},
			insert: {
				title: 'Insert',
				text: 'A click on an entry selects it; Ctrl + click adds or removes one, Shift + click selects a range, Ctrl + A all of them (while the list has the focus). A double click, Enter or “Insert” in its menu puts the selected entries at the playhead, one after another – or drag one onto the timeline (it starts where you drop it) or the preview (at the playhead). They keep their place in the picture and go in front of what they overlap. Media from the global library is copied into the project and appears in the media bin.'
			},
			manage: {
				title: 'Manage',
				text: 'Right-click an entry or use its ⋯ button: insert, rename, move or copy into the other library, or remove – for all selected entries. To rename, click the name of the selected entry or press F2; Enter or clicking elsewhere keeps the name, Esc keeps the old one. Dragging an entry into the other section moves it; moving into this project copies its media into the media bin. Removing asks first – it can’t be undone, and removing from “All projects” also deletes the media copies only that entry used. Elements already inserted stay.',
				tip: 'Library or clipboard? The clipboard is for quickly repeating something now, also into another project. The library is for building blocks you need again and again over time.',
				keys: [['F2'], ['Del']]
			},
			view: {
				title: 'View and search',
				text: 'The buttons at the top switch between two views; your choice is remembered. The search field next to them narrows both sections to entries whose name or elements match (e.g. “arrow” or a text); Esc clears it.',
				options: {
					list: { label: 'List', text: 'One line per entry with a small preview – many entries at a glance.' },
					grid: { label: 'Tiles', text: 'Two columns with a large preview – easier to recognize what an entry looks like.' }
				},
				tip: 'Use the list once you have many building blocks and know them by name; tiles while you are still collecting them or tell them apart by their look.'
			}
		}
	},
	canvas: {
		title: 'Canvas',
		items: {
			size: {
				title: 'Canvas size',
				text: 'The canvas is the picture of your video: everything is placed on it, and the export uses its size. The first recording or video sets it; an empty project starts with the size you choose.',
				options: {
					landscape: { label: 'Full HD 16:9 (1920×1080)', text: 'Standard for YouTube, presentations and websites. HD (1280×720) is smaller, QHD and 4K larger.' },
					portrait: { label: 'Portrait 9:16 (1080×1920)', text: 'Full-screen on phones: Shorts, Reels, TikTok, stories.' },
					feed: { label: 'Portrait 4:5 and Square 1:1', text: 'Take up a lot of space in social media feeds.' },
					custom: { label: 'Custom', text: 'Any even size from 16 to 7680 pixels.' }
				},
				tip: 'Choose the format of the place where the video will be shown. Larger than your recording doesn’t make it sharper – 4K only pays off if you recorded a 4K screen.'
			},
			change: {
				title: 'Change the canvas size',
				text: '“Canvas size …” in the “Canvas” tab opens one list of every way to size the canvas, the current size at the top right. Pick an entry – its new size stands beside it, the line below the list says what happens to the content – and “Apply” sets it; “Cancel” or Esc leaves everything as it is. Entries that would change nothing are grayed out. Each change is one step you can undo.',
				options: {
					grow: { label: '“All clips 1:1”', text: 'The canvas grows until every clip that is shown scaled down fits at its full size. Existing content keeps its size in pixels and moves to the center. Larger export, sharper picture.' },
					largest: { label: '“Largest clip”', text: 'The canvas shrinks to the frame the largest clip with a picture has on it right now. Nothing is scaled; content outside reaches over the edge.' },
					clip: { label: '“Original size of …”', text: 'One entry per clip with a picture (named after its media, the selected clip first and chosen): the canvas takes the original size of the clip’s visible part – a crop counts – centered on the clip, which then fills it 1:1. Can get smaller or larger.' },
					size: { label: 'Sizes and “Custom”', text: 'The formats from “Canvas size” above, or any even width and height from 16 to 7680 pixels. Content keeps its size in pixels and stays centered; on a smaller canvas it can reach over the edge.' }
				},
				tip: 'After cropping a screen recording to a window, take “Largest clip” (keeps the clip as large as it is now) or the clip’s original size (the window sharp at its own resolution). For a fixed format such as a feed, take a size.'
			},
			fitToClip: {
				title: 'Fit canvas to clip',
				text: '“Fit canvas to clip” in the “Canvas” tab and the “Clip” tab (also in the context menu of a clip and under “Content” in the tab “Properties”) works on the selected clip with a picture and gives the canvas the original size of the clip’s visible part – a crop counts. Without such a clip selected, or when the canvas already fits it, the button is grayed out; under “Content” the new size stands below it. “Canvas size …” offers the same for every clip as “Original size of …”. The clip then fills the canvas 1:1; everything else keeps its size in pixels around the clip’s center, webcams in their default place move to the new corner. The canvas can get smaller or larger. Can be undone.',
				tip: 'Use it when a recording is shown scaled down and should be exported sharp at its own resolution, or to export exactly one clip. Unlike “Largest clip”, it uses the original size of the clip you chose, not the frame it has on the canvas right now.'
			},
			enlarge: {
				title: 'Enlarge canvas?',
				text: 'If you insert material larger than the canvas, it is shown scaled down, and you are asked whether the canvas should grow. Smaller material is inserted at 100 % in the center, never enlarged.',
				options: {
					grow: { label: 'Enlarge canvas', text: 'The new material is shown 1:1 and sharp; the existing content keeps its size and moves to the center. The export gets larger.' },
					keep: { label: 'Keep size', text: 'The output size stays; the new material stays scaled down.' }
				},
				tip: 'Enlarge if the new material is your main content, e.g. a recording on a larger screen. Keep the size if the video has to fit a fixed format or the material is only a side element. “Canvas size …” in the “Canvas” tab offers it again later as “All clips 1:1”.'
			},
			background: {
				title: 'Background',
				text: 'Visible wherever nothing covers the canvas: in gaps, around picture-in-picture clips and during fades. “Background” in the “Canvas” tab opens the colors; the strip below its icon shows the current one. “None” makes the canvas see-through, the “Opacity” button half see-through; the preview then shows a checkerboard behind it. A change can be undone like any other; dragging in the color field is one step.',
				options: {
					color: { label: 'A color (default: black)', text: 'Every format shows it the same.' },
					none: { label: 'None or see-through', text: 'Kept by pictures as PNG or WebP (“Export” → “Picture”, “Copy picture”, “Save picture”). Videos, GIF, JPEG and JW Library playlists can’t hold it: there see-through parts are black.' }
				},
				tip: 'For a screenshot with arrows or callouts beside it that should sit on any page, choose “None” and copy or save it as PNG. For videos keep a color – see-through parts would be black anyway.'
			}
		}
	},
	timeline: {
		title: 'Timeline',
		items: {
			playhead: {
				title: 'Playhead',
				text: 'Click or drag in the ruler to move the playhead. The arrow keys step one frame, with Shift one second (held down, they keep going). “Go to start”, “Play/Pause” and “Go to end” are in the “Home” tab; the time of the playhead is in the footer.',
				keys: [['Space'], ['K'], ['←'], ['→'], ['Home'], ['End']]
			},
			tracks: {
				title: 'Tracks',
				text: 'Higher tracks are in front – the top row is the front. Drag an element up or down to another track; if the target is occupied at that time, a new track is created. Ctrl + ↑/↓ moves it one step, with Shift all the way. The “+” row creates a new track in front.',
				keys: [['Ctrl', '↑'], ['Ctrl', '↓']]
			},
			trackStates: {
				title: 'Track header',
				text: 'The buttons in front of each track apply to all elements on it; a pressed button is switched on. A right click on the track header offers the same switches.',
				options: {
					hide: { label: 'Hide track', text: 'No picture and no sound – in the preview and in the export.' },
					mute: { label: 'Mute track', text: 'Only the sound is gone; the picture stays.' },
					lock: { label: 'Lock track', text: 'Elements can no longer be selected, moved or deleted by accident. Deleting time elsewhere still moves them along, so everything stays in sync.' }
				},
				tip: 'Hide a track to compare versions, mute it to judge the rest without its sound, and lock the main recording once it is cut, so you don’t move it while placing annotations.'
			},
			select: {
				title: 'Select',
				text: 'A click selects the element with its linked ones; Alt + click only this one; Ctrl or Shift + click adds or removes. Dragging moves all selected elements together. “Select all” (“Home” tab, or Ctrl + A while the preview or the timeline has the focus) selects every element; Esc clears the selection.',
				keys: [['Ctrl', 'A'], ['Esc']]
			},
			move: {
				title: 'Move and trim',
				text: 'Drag an element to move it in time; it stops at its neighbors on the same track and snaps to edges and the playhead (the switch “Snap” in the “Home” tab, Alt does the opposite). Drag the ends of a clip to trim it.'
			},
			ripple: {
				title: 'Delete and trim: what moves',
				text: 'When time is removed, everything later on all tracks moves up – but only where nothing else remains at that time. A picture-in-picture clip or an annotation still lying there keeps the time. When you lengthen a clip, it first fills free space on its track; only what goes beyond pushes everything later on all tracks.',
				options: {
					noGap: { label: 'Normal', text: 'The gap closes as far as possible.' },
					gap: { label: 'With Shift', text: 'A gap remains when deleting; when trimming, the rest stays where it is.' },
					audio: { label: 'Audio clips and annotations', text: 'Deleting them never removes time: background music doesn’t shift your cut.' }
				},
				tip: 'Use the normal way to cut out mistakes. Use “Delete, leave a gap” (the arrow under “Delete”, or Shift + Del) if later elements are already placed exactly in time, e.g. to music.',
				keys: [['Del'], ['Shift', 'Del']]
			},
			split: {
				title: 'Split',
				text: '“Split” (“Home” tab) cuts the selected elements under the playhead – with no selection there, all clips under the playhead. There is no fade at the cut.',
				keys: [['S']]
			},
			hold: {
				title: 'Hold frame',
				text: 'Inserts a still frame of the selected clips (or of all clips with a picture) at the playhead (“Home” tab); the arrow below the button chooses its length (1, 2, 3 (default), 5 or 8 s). Everything later moves back. Other clips under the playhead – including audio – are split and get a gap; still frames are silent.',
				tip: 'Use it to give viewers time to read something or to explain a step. 2–3 seconds suit a short pause; for longer explanations, record your voice on its own track over the still frame.',
				keys: [['F']]
			},
			link: {
				title: 'Link',
				text: '“Link” (“Arrange” tab, context menu) links the selected elements, so a click selects, moves and deletes them together; “Unlink” separates them. Grayed out when there is nothing to link or unlink.',
				keys: [['Ctrl', 'G'], ['Ctrl', 'Shift', 'G']]
			},
			clipboard: {
				title: 'Copy, cut, paste',
				text: 'Copies the selected elements – clips and annotations – and pastes them at the playhead: the earliest one starts there, the spacing between them stays, and they keep their place in the picture. The copy goes in front of everything it overlaps and is selected; one undo step. Linked copies are linked among themselves, never with the originals. Zoom segments are not copied.',
				options: {
					cut: { label: 'Cut', text: 'Copies and then deletes like Del – later elements move up. Elements on locked tracks stay.' },
					duplicate: { label: 'Duplicate', text: '“Duplicate” (tab “Home”, group “Clipboard”, and the context menu) copies the selected elements right after the last of them, in the same place in the picture and in front of what lies there – without the clipboard. The copy is selected; one undo step.' },
					picture: { label: 'A picture', text: 'If the clipboard holds a picture you copied after your elements (a screenshot, a picture from another program), paste puts that picture into the media bin and at the playhead instead. Copying elements here replaces a picture copied before.' },
					other: { label: 'Other project', text: 'The clipboard is shared by all tabs and projects in this browser. Pasting into another project copies the videos, audio files and images it needs into that project’s media bin, so it works on its own afterwards. If a medium no longer exists (project or file deleted), its elements are left out with a message.' }
				},
				tip: 'To repeat an annotation later (e.g. the same arrow style for each step), copy it, move the playhead and paste. For the same element at the same time in another project, place the playhead there first.',
				keys: [['Ctrl', 'C'], ['Ctrl', 'X'], ['Ctrl', 'V']]
			},
			layer: {
				title: 'Change the layer',
				text: 'What is in front is decided by the track: higher tracks are drawn later and cover lower ones – also spotlight and blur only affect what lies below them. Change the layer of the selected element in the “Arrange” tab, the context menu, with the shortcuts or by dragging its bar up or down in the timeline; commands that would change nothing are grayed out.',
				options: {
					forward: { label: 'One layer forward / back', text: 'Jumps in front of (behind) the next element that is visible at the same time – not simply one track further, so every step changes what you see.' },
					front: { label: 'To the front / back', text: 'In front of (behind) everything that overlaps it in time.' }
				},
				tip: 'An annotation that should stay bright next to a spotlight (e.g. a frame or arrow) has to be in front of the spotlight. Elements on locked tracks cannot be moved; unlock the track first.',
				keys: [['Ctrl', '↑'], ['Ctrl', '↓'], ['Ctrl', 'Shift', '↑'], ['Ctrl', 'Shift', '↓']]
			},
			menu: {
				title: 'Context menu',
				text: 'A right click on an element – in the timeline or the preview – selects it (unless it already is) and lists everything you can do with it: cut, copy, paste, delete (also with a gap), split, hold frame, change the layer, link and unlink, crop, remove crop, fit, fill, fit canvas to clip, edit barcode, add to the library and select all. What can’t act on the selection is grayed out. On an empty spot in the timeline it moves the playhead there, so “Paste” inserts at that spot.'
			},
			view: {
				title: 'Timeline zoom and height',
				text: 'Ctrl + mouse wheel, the slider above the tracks or “Zoom in”/“Zoom out” in the “View” tab zoom the timeline (up to 32×); “Show all” fits everything. Drag the bar above the timeline to give it more or less height; double-click restores it.'
			},
			hide: {
				title: 'Hide the timeline',
				text: '“Timeline” in the “View” tab hides or shows it; the preview then takes the whole height. The project remembers it, on every device. A pasted screenshot starts without a timeline: then everything you add lasts as long as the picture, so it is always in sight. Playback and the commands of the ribbon and the context menu work as before.',
				tip: 'Hide it while you mark up a single picture; show it as soon as something should appear one after another or the project becomes a video.'
			}
		}
	},
	preview: {
		title: 'Preview',
		items: {
			edit: {
				title: 'Move and resize',
				text: 'Click an element in the preview to select it, drag it to move it and drag its corners to resize it. A click selects the front-most element under the mouse (covered ones: see below); a click on an empty spot or Esc clears the selection.'
			},
			snap: {
				title: 'Snapping',
				text: 'Elements snap to the canvas edges and center, to the edges and centers of other elements and to equal spacing between them – lines and distances show what they snapped to. The icon on a line tells where it comes from: a frame for the canvas, otherwise the type of the element, which is outlined as well. The switch “Snap” in the “Home” tab turns it on or off for preview and timeline; holding Alt while dragging does the opposite.',
				keys: [['Alt']]
			},
			axis: { title: 'One direction', text: 'Hold Shift while moving to move only horizontally or vertically.', keys: [['Shift']] },
			nudge: {
				title: 'Arrow keys',
				text: 'After clicking into the preview, the arrow keys move the selected element by one canvas pixel, with Shift by ten. A series of key presses is one undo step.',
				keys: [['←'], ['↑'], ['→'], ['↓'], ['Shift', '←']]
			},
			covered: {
				title: 'Select covered elements',
				text: 'A click always hits the front-most element. To reach one below it, there are three ways:',
				options: {
					menu: { label: 'Right click', text: 'The context menu lists under “Select element” everything under the mouse pointer, front-most first. Pointing at an entry highlights the element in the preview, a click selects it.' },
					tab: { label: 'Tab', text: 'After clicking into the preview, Tab selects the next element under the playhead from front to back, Shift+Tab the previous one.' },
					timeline: { label: 'Timeline', text: 'A click on its bar in the timeline.' }
				},
				tip: 'Once selected, a covered element stays on top for editing: you can move and resize it in the preview directly, even though it is still drawn behind the others. A simple click (without dragging) on an element in front of it still selects that one. To bring it to the front for good, change its track (Ctrl+↑).',
				keys: [['Tab'], ['Shift', 'Tab']]
			},
			paused: {
				title: 'While paused',
				text: 'The paused preview shows everything at full opacity and without zoom, so all elements can be edited. The zoom area under the playhead is marked with a dashed frame. Fades, self-drawing shapes and zoom are shown while playing and in the export.'
			}
		}
	},
	clips: {
		title: 'Clips',
		items: {
			placement: {
				title: 'Position in the picture',
				text: 'A clip can be any size anywhere on the canvas (picture in picture). New clips appear at their original size (larger ones scaled down to fit). The buttons set it to one of two standard placements.',
				options: {
					fit: { label: 'Fit', text: 'The whole picture is visible; free space shows the background color.' },
					fill: { label: 'Fill', text: 'The canvas is covered completely; edges of the picture may be cut off.' }
				},
				tip: 'Fit for screen recordings – nothing important gets cut off. Fill for camera pictures or when a different aspect ratio must not leave bars.'
			},
			crop: {
				title: 'Crop',
				text: 'Clips with a picture and images can be cropped. “Crop” in the tab “Clip” or “Image” (also under “Content” in the tab “Properties”, in the context menu, or double-click the clip or image in the preview) shows the outline of the whole picture dashed; drag the edges or corners to cut away what you don’t want to show. The picture stays in place, only its frame gets smaller, and the edges snap like everything else. The fields Left, Top, Right and Bottom set the cut in pixels of the recording or image; the export shows only the visible part, the project keeps the whole picture. Clicking “Crop” again (it stays pressed while cropping), Esc or Enter ends cropping; “Remove crop” shows the whole picture again (grayed out without a crop). “Fit” and “Fill” then use the cropped part.',
				tip: 'To show a program with its dialogs and menus, record the whole screen and crop to the area of the program window. Then “Largest clip” or the clip’s “Original size of …” under “Canvas size …” reduces the canvas to it. Hold frames and split clips keep the crop.',
				keys: [['Esc'], ['Enter']]
			},
			shape: {
				title: 'Shape',
				text: 'How the clip is cut out.',
				options: {
					rect: { label: 'Rectangle', text: 'The full picture.' },
					rounded: { label: 'Rounded', text: 'Rounded corners – a softer look for picture in picture.' },
					circle: { label: 'Circle', text: 'A centered circle; the sides are cut off.' }
				},
				tip: 'A circle suits a webcam picture with your face in the middle; keep the full screen recording a rectangle.'
			},
			windowPosition: {
				title: 'Window position',
				text: 'Only active if the recorded window changed its size (otherwise grayed out). The clip has the size of the largest window; while the window was smaller, the rest stays empty. The 3×3 grid sets where the smaller window sits. A cropped clip leaves the window where it was.'
			},
			volume: {
				title: 'Volume',
				text: 'Per clip from 0 to 100 %; the button next to it (and “Mute” in the “Clip” tab) mutes it – pressed while muted. The waveform in the timeline follows the volume.',
				tip: 'Turn background music down to 15–30 % so speech stays clear.'
			},
			fades: {
				title: 'Fades',
				text: 'Fade in and out per clip (0 = none): the picture becomes transparent and what is below shows through, the sound gets quieter. Still frames only fade the picture, audio clips only the sound.'
			}
		}
	},
	annotations: {
		title: 'Annotations',
		items: {
			add: {
				title: 'Add',
				text: 'Choose a command in the “Insert” tab or a tile in the “Annotations” or “Text” panel, then add it in the preview at the playhead. What has a size of its own – step, click, text, icon, image, barcode – hangs see-through at the mouse pointer and a click places it with its middle there. Arrow, line, frame, ellipse, highlighter, spotlight, blur and speech bubble are drawn with two points: drag from one point to the other, or click the first point and then the second (for the speech bubble: its tip, then the middle of its box). The new annotation is selected, and the command stays chosen (shown pressed) for the next one until you press Esc or choose it again; Esc after a first point only takes that point back. It snaps like moving does (the “Snap” switch, Alt the opposite). You can also drag a tile onto the preview or the timeline. “Shapes” in the tab offers arrow, line, frame and ellipse. Annotations zoom along with the picture.',
				tip: 'Several steps in a row: choose “Step” once and click each place – the numbers count up by themselves. A tile dragged onto the timeline is the way to put something at another time than the playhead.'
			},
			shapes: {
				title: 'Arrow, line, frame, ellipse',
				text: 'Point at or mark something. Color and line width (1 px up to a tenth of the canvas height; the arrowhead grows along) are set under “Appearance” in the tab “Properties”; a line can be dashed, a frame can get rounded corners.'
			},
			pen: {
				title: 'Hand-drawn and drawing itself',
				text: 'Arrow, line, frame and ellipse can look as if drawn with a pen and draw themselves when they appear – e.g. circling something on screen.',
				options: {
					sketch: { label: 'Hand-drawn', text: 'Slightly irregular strokes: an ellipse circles a bit more than once with an overshoot, a frame consists of four strokes reaching over the corners, arrow and line curve slightly and the arrowhead is drawn open. The irregularity is fixed per element, so it looks the same in preview and export and does not change when you move it; a copy gets its own.' },
					drawIn: { label: 'Draw in', text: 'Time in seconds in which the shape draws itself after its start (0 = appears at once). An exact arrow draws its shaft first, then the head appears. Dashed lines stay dashed. In the paused preview the shape is always complete; it draws while playing and in the export.' }
				},
				tip: 'To circle something: ellipse, hand-drawn, draw in 0.5–0.8 s and set the fade-in to 0, so the stroke appears fully colored. Faster than 0.3 s hardly reads as drawing, slower than 1.5 s feels sluggish. An arrow drawing itself in about 0.4 s points the eye in the right direction.'
			},
			highlight: {
				title: 'Highlighter',
				text: 'A colored, translucent area over text or a button. The opacity of the color sets how much shines through (default 40 %).'
			},
			spotlight: {
				title: 'Spotlight',
				text: 'Draws the eye to an area by toning down everything outside it – also clips and annotations on lower tracks. Darkening and blurring work on their own or together.',
				options: {
					color: { label: 'Color', text: 'Darkens (or tints) the surroundings. The opacity of the color is the strength (default black at 60 %); 0 % turns darkening off.' },
					blur: { label: 'Blur', text: 'Blurs the surroundings, in canvas pixels; 0 px (default) turns it off. Higher values make the rest unrecognizable.' },
					shape: { label: 'Shape', text: 'Rectangle (with corner radius; a large radius gives a pill shape) or ellipse filling the frame – with an equally wide and high frame a circle.' }
				},
				tip: 'Darkening at 40–60 % is the clearest guide and keeps the rest readable. Blur only (opacity 0 %) when the surroundings should keep their colors, e.g. a busy desktop next to a dialog. Both together when a restless background still draws attention; then a weaker darkening (20–40 %) is enough. Ellipse for faces, webcam areas and round icons; rectangle with a small radius for buttons, fields and windows.'
			},
			blur: {
				title: 'Blur',
				text: 'Blurs the marked area, e.g. passwords, e-mail addresses or names – also clips and annotations on lower tracks. To blur everything except an area, use the spotlight.',
				options: {
					shape: { label: 'Shape', text: 'Rectangle (with corner radius) or ellipse filling the frame.' }
				},
				tip: 'For sensitive data, use a high strength and make the area a bit larger than the text, and check the result frame by frame in the export. For text, the rectangle is the safest shape – an ellipse leaves the corners sharp. Ellipse for faces.'
			},
			step: {
				title: 'Step',
				text: 'A numbered circle for instructions. New steps get the next number – the preview at the mouse pointer already shows it – and you can change it. The number is automatically black or white, whichever reads better on the color.'
			},
			click: {
				title: 'Click',
				text: 'Marks a mouse click with a short animation. Click in the preview where the click happens and set its start to the moment of the click; new clicks last 0.6 s, and the animation plays once over the duration (longer = slower). Drag the corner handle to change the size. When stopped, the preview shows the animation’s shape.',
				options: {
					ripple: { label: 'Ripple (default)', text: 'A ring spreads out and fades – the classic click.' },
					rings: { label: 'Double ring', text: 'Two rings one after the other – reads well as a double click.' },
					dot: { label: 'Dot', text: 'A filled dot pops up and shrinks – stands out on busy content.' },
					burst: { label: 'Rays', text: 'Short lines spring outward – lively, good for important clicks.' }
				},
				tip: 'Choose one style per video and keep it. Pick a color that contrasts with the content; with a hidden mouse pointer, a click annotation shows where something happens.'
			},
			image: {
				title: 'Image',
				text: 'Your own images from the media bin, e.g. a logo. They keep their aspect ratio; “Fit” and “Fill” place them on the canvas, the corner radius rounds them. With a transparent PNG or SVG, the shadow follows the outline.'
			},
			icon: {
				title: 'Icon',
				text: 'Icons from the “Icons” panel (“Icon” in the “Insert” tab opens it): click one, then click in the preview where it goes – it stays chosen for more of the same until Esc. The color including opacity is set under “Appearance” in the tab “Properties”.'
			},
			barcode: {
				title: 'Barcode and QR code',
				text: '“Barcode …” (tab “Insert”, next to “Icon”) makes a QR code or a barcode of what you type – plain text, a web address, Wi-Fi access, a contact and more – and hangs it at the mouse pointer: a click in the preview places it at the playhead. The code is drawn as vectors, so it stays sharp at every size, and keeps its aspect ratio. Kind, colors and options are remembered for the next code, the content never. “Edit barcode …” (“Content” in the tab “Properties”, context menu) opens the same dialog to change it; its middle and width stay.',
				tip: 'Keep it dark on light with the quiet zone on, at least a fifth of the picture high, and on screen for a few seconds – long enough for a phone camera to read it from the video.'
			},
			shadow: {
				title: 'Shadow',
				text: 'A soft drop shadow that lifts the element off the picture. On by default; a text with a background starts without, and there the box carries the shadow.',
				tip: 'Keep it on for elements over busy or changing content; turn it off on calm, plain backgrounds for a flat look.'
			},
			fades: {
				title: 'Fades and duration',
				text: 'Each annotation fades in and out over its own duration (default 0.2 s, 0 = off). If both together are longer than the element, they are shortened; if the element gets shorter later, the field turns yellow and the tooltip shows what is actually used.'
			},
			styles: {
				title: 'Remembered settings',
				text: 'What you set in the tabs “Properties” and “Text box” – color, font, size, line width, shadow, fades, duration – and sizes dragged at a corner apply to the next new element of the same type, in all projects. Position, text and step number are not remembered.'
			}
		}
	},
	text: {
		title: 'Text & speech bubble',
		items: {
			typing: {
				title: 'Typing the text',
				text: 'You type right on the preview: a new text or speech bubble is ready to be typed into at once. To change the text later, double-click it, or select it and press Enter or F2, or choose “Edit text” in the tab “Text box”. The field lies over the box in its font, size, alignment and color. Clicking elsewhere keeps what you typed – as one step to undo –, Esc puts back what was there.',
				keys: [['Enter'], ['F2'], ['Esc']]
			},
			box: {
				title: 'Text box',
				text: 'The handles change only the box, never the font: the left and right side set the width (the text wraps, the height follows it), the top, bottom and corners a fixed size (Shift keeps a corner’s proportions); text that doesn’t fit a fixed size runs out below the box. Press K while dragging a handle to scale the font with the box. The group “Size” of the tab “Text box” switches between the three. A box that would get larger than the canvas wraps to the canvas width and, if needed, gets a smaller font.',
				options: {
					autoWidth: { label: 'Auto width (default)', text: 'As wide as the longest line; lines break only where you press Enter. For labels and titles.' },
					autoHeight: { label: 'Auto height', text: 'Keeps its width; lines wrap and the box grows with the text. For longer texts.' },
					fixedSize: { label: 'Fixed size', text: 'Keeps width and height, e.g. a background of a set size; text that doesn’t fit runs out below.' }
				},
				tip: 'Change the font size with “Font size”, not by dragging – the box keeps its place and width. Pick auto height when the text should wrap within a column, fixed size only when the background must not change.',
				keys: [['K']]
			},
			format: {
				title: 'Formatting the text',
				text: 'Parts of the text can be bold, italic, underlined, in another font, size or color, and paragraphs can be bullets or numbered: while you type in the box, select words and choose the format in the tab “Text box” (it appears while a text or speech bubble is selected), or press Ctrl+B, Ctrl+I, Ctrl+U. In a list, Enter starts the next item (on an empty one it ends the list), Tab and Shift+Tab change its level. With nothing selected in the box, or with the box only selected and not typed into, a format applies to the whole box, and its parts lose their own value of it. “Line spacing” is in the same tab: 1.0 to 2.0 (texts made before keep 1.25).',
				options: {
					size: { label: '“Font size”', text: 'Opens a field for any size from 1 to 400 canvas pixels – type it and press Enter, use ↑/↓, drag the field’s name sideways or turn the mouse wheel over it – and below it the usual sizes from 12 to 200 pixels.' }
				},
				tip: 'Set font, size and color for the whole box; select single words only for an emphasis. A bullet list of three or four short points reads better in a video than running text.',
				keys: [['Ctrl', 'B'], ['Ctrl', 'I'], ['Ctrl', 'U']]
			},
			font: {
				title: 'Font',
				text: 'Fonts are included in the app and work offline, each with bold and italic (Caveat has no italic of its own: it is slanted). Below them the menu “Font” lists “My fonts” – those you added in the tool Fonts (“Manage fonts …” at its end opens it); a face such a font lacks is drawn in its regular one.',
				options: {
					system: { label: 'System font', text: 'The font of your operating system – neutral and familiar.' },
					inter: { label: 'Inter', text: 'Very readable at small sizes; good for labels.' },
					montserrat: { label: 'Montserrat', text: 'Wide and striking; good for titles.' },
					caveat: { label: 'Caveat', text: 'Handwriting – personal notes and hints.' },
					mono: { label: 'JetBrains Mono', text: 'Same width for every character – code and commands.' }
				},
				tip: 'Use one font for running text and at most a second one for titles. For code, always a monospaced font.'
			},
			align: {
				title: 'Alignment',
				text: 'Left, centered, right or justified. Justified text spreads the words to the full width; the last line of each paragraph stays left-aligned.'
			},
			background: {
				title: 'Background color, corner radius, inner margin',
				text: 'A box behind the text makes it readable on any picture (“Background” in the tab “Properties”). Corner radius rounds the box; “Inner margin” sets the space between the box’s edge and the text for each side on its own (“Top”, “Right”, “Bottom”, “Left”, in canvas pixels) – with “Same on all sides” on, one field sets all four. A text can do without a background, a speech bubble always has one.',
				tip: 'A dark box at about 65 % opacity (the default) keeps white text readable on any content. Without a background, turn on the shadow.'
			},
			callout: {
				title: 'Speech bubble',
				text: 'A text box with a pointer. Drag the round handle at its tip to point at something; moving the box takes the tip along.'
			}
		}
	},
	zoom: {
		title: 'Zoom',
		items: {
			segments: {
				title: 'Zoom segments',
				text: '“Zoom segment” in the “Insert” tab or the tile in the “Zoom” panel shows the zoom area as a dashed frame at the mouse pointer; a click in the preview adds the zoom segment there at the playhead. It enlarges an area of the picture for a while and lies on its own track above the others. Between segments the full picture is shown. While paused, the preview shows the full picture with the zoom area as a dashed frame; click its label or edge to select it.'
			},
			level: {
				title: 'Zoom level',
				text: 'How much the area is enlarged: 1.1× to 6× under “Content” in the tab “Properties”, up to 10× by dragging the corners in the preview. The area always keeps the canvas’ aspect ratio.',
				tip: '1.5–2.5× is usually enough to make small text readable. Higher levels enlarge the recorded pixels – the picture gets soft, unless you recorded with “Very high” quality on a large screen.'
			},
			transition: {
				title: 'Transition',
				text: 'How long zooming in and out takes, each on its own (default 0.6 s, 0 = hard cut).',
				tip: '0.4–0.8 s feels calm and natural. Use a hard cut only if the change should be abrupt.'
			}
		}
	},
	properties: {
		title: 'Properties',
		items: {
			tab: {
				title: 'The tab “Properties”',
				text: 'While an element or a zoom segment is selected, the ribbon shows the tab “Properties”. Its five buttons each open the settings of one kind below them: “Content” (step number, click style, “Fit”, “Fill” and crop of an image, barcode, zoom level, and for clips the source, “Fit” and “Fill”, crop, window position and “Fit canvas to clip”), “Appearance” (color, line width, shadow, shape – annotations and clips with a picture), “Background” (texts and speech bubbles), “Audio” (clips with sound) and “Time” (duration and fades – every element). A button that doesn’t apply to the selection is grayed out. Font, size and formats of a text are in the tab “Text box”; the canvas size and the project’s background color in the tab “Canvas”.',
				tip: 'Change one thing and watch the preview: every change shows at once and can be undone step by step. Buttons inside (e.g. “Remove crop” without a crop) are grayed out where they can’t act, never hidden.'
			},
			numbers: {
				title: 'Number fields',
				text: 'Type a value (comma or point), use ↑/↓ (Shift: ×10), drag the label left or right (Shift: ×10, Alt: ×0.1) or turn the mouse wheel over the label or the focused field (one notch, one step; Shift ×10, Alt ×0.1). Sizes are in pixels of the canvas.'
			},
			colors: {
				title: 'Colors',
				text: 'Preset colors in the first row, your own colors below – the latest ones you picked and those used in the project. The swatches always show the color opaque, so it stays recognizable; how translucent it is shows the “Opacity” button (color over a checkerboard and percent). The picker on the right offers any color.',
				options: {
					opacity: { label: 'Opacity', text: '100 % is opaque, 0 % invisible. Highlighter and spotlight use it as their strength.' },
					palette: { label: 'Preset colors', text: 'Drag a color from the second row onto a preset to replace it; drag a preset onto another one to swap them. They apply in all color fields and all projects. The button next to the picker restores the default colors (only shown after a change).' }
				},
				tip: 'Put the colors you use again and again – e.g. your brand colors – into the presets once; then they are one click away in every project and do not get pushed out of the recent colors.'
			}
		}
	},
	export: {
		title: 'Export',
		items: {
			start: {
				title: 'Starting the export',
				text: '“Export” is in the tab “File” (group “Project”). It opens the export settings; the file is only rendered when you start it there. While the project is empty, it is grayed out.'
			},
			picture: {
				title: 'Copy picture, save picture',
				text: 'In the tab “File”, group “Picture”, without the export dialog: “Copy picture” puts the picture at the playhead into the clipboard as PNG, “Save picture” saves it as PNG next to the project, named after it (a name already taken gets a number; nothing is replaced) – a message offers “Show in Files”. Both take the canvas size and draw every element fully, as the paused preview shows it, also at the start of a fade-in; a see-through background stays see-through.',
				tip: 'To paste the picture into a chat, a document or an e-mail, copy it. To keep it or send it later, save it. For JPEG, WebP or another size, take “Export” → “Picture”.',
				keys: [['Ctrl', 'Alt', 'C'], ['Ctrl', 'Alt', 'S']]
			},
			format: {
				title: 'Format',
				text: 'At the top of the export settings. The settings below change with the format.',
				options: {
					mp4: { label: 'MP4 (default)', text: 'Video with sound that plays almost everywhere: browsers, phones, video platforms, presentation programs.' },
					webm: { label: 'WebM', text: 'Open video format with sound (VP9 or AV1, Opus). Often a bit smaller at the same quality; plays in every browser, but not in every other program.' },
					gif: { label: 'GIF', text: 'Animated picture without sound that plays everywhere right away and endlessly – also where videos don’t play automatically. Only 256 colors per frame and large files for longer clips.' },
					picture: { label: 'Picture', text: 'The picture at the playhead as PNG, JPEG or WebP, as the video shows it there (fades included). PNG is exact and the largest, JPEG small and readable everywhere, WebP smaller still but not opened by every program (off where the browser can’t write it). A see-through background stays see-through in PNG and WebP; JPEG shows it black.' },
					playlist: { label: 'JW Library', text: 'The video as MP4 in a JW Library playlist (.jwlplaylist) with one item, named after the project, its thumbnail the first picture. In JW Library: “Playlists”, then add a playlist and import the file.' }
				},
				tip: 'Take MP4 for everything with sound or longer than half a minute. GIF suits short, silent demos for READMEs, tickets, wikis and chats. WebM if the video is meant for the web and should be as small as possible. “Picture” for a screenshot of one moment, “JW Library” to show the video in a talk.'
			},
			resolution: {
				title: 'Resolution',
				text: 'MP4, WebM, the picture and the playlist. “Original” is the canvas size; 75 %, 50 % and 25 % shrink it proportionally, followed by fixed heights. Only smaller sizes can be chosen – the video is never enlarged, because that would only make it bigger, not sharper.',
				tip: 'Keep “Original” unless the file has to be smaller: 1080p is enough for almost every website, 720p for e-mail and chat.'
			},
			quality: {
				title: 'Quality',
				text: 'MP4, WebM and the playlist. The data rate of the video. The numbers are for 1080p at 30 fps; smaller resolutions need proportionally less.',
				options: {
					low: { label: 'Low', text: 'About 2.5 Mbit/s – small files, visible loss with movement and fine text.' },
					medium: { label: 'Medium', text: 'About 4.4 Mbit/s – fine for slides and calm screen work.' },
					high: { label: 'High (default)', text: 'About 7.5 Mbit/s – sharp text, good for most videos.' },
					veryHigh: { label: 'Very high', text: 'About 12.4 Mbit/s – for a lot of movement or if the video will be edited again.' },
					custom: { label: 'Custom', text: 'Set the bitrate in Mbit/s yourself.' }
				},
				tip: 'Take “High”. Platforms like YouTube compress again anyway – “Very high” gives them the best starting point. Choose “Medium” or “Low” if the file has to be small.'
			},
			frameRate: {
				title: 'Frame rate',
				text: 'MP4, WebM and the playlist: 15, 24, 30 or 60 pictures per second. 60 fps needs about 1.5 times the data.',
				tip: 'Use the frame rate you recorded with (usually 30). 15 is enough for pure slide shows; 24 gives a film look.'
			},
			audio: {
				title: 'Audio',
				text: 'MP4, WebM and the playlist. Data rate of the sound, or “No audio”.',
				tip: '128 kbit/s is enough for speech, 192 (default) is safe for everything, 256 for music.'
			},
			endAction: {
				title: 'JW Library: at the end',
				text: 'What JW Library does when the video has played, as it names it; you can change it there later.',
				options: {
					continue: { label: 'Continue', text: 'Goes on to the next item of the playlist.' },
					stop: { label: 'Stop', text: 'Goes back to the playlist.' },
					freeze: { label: 'Freeze (default)', text: 'Keeps the last picture on screen until you go on.' },
					repeat: { label: 'Repeat', text: 'Plays the video again.' }
				},
				tip: 'For a talk take “Freeze”: the screen doesn’t jump back to the list when the video ends.'
			},
			estimate: {
				title: 'Estimated size',
				text: 'Calculated from the data rates and the duration. The real file is often smaller, especially with calm screen content. For GIF there is no estimate, because its size depends almost entirely on the content.'
			},
			gifWidth: {
				title: 'GIF: width',
				text: 'Width of the GIF in pixels (800 px by default); the height follows the canvas. Alternatively 75 %, 50 % or 25 % of the canvas width. Here too, nothing is enlarged.',
				tip: 'Keep 800 px for READMEs and tickets; take 1024 or 1280 px only if small text must stay readable – every step makes the file noticeably larger.'
			},
			gifFrameRate: {
				title: 'GIF: frame rate',
				text: '10, 15 (default), 20 or 25 pictures per second. Pictures that don’t change are merged, so still images cost almost nothing; more pictures per second only cost where something moves.',
				tip: '10 is enough for clicks and typing, 15 looks smooth for mouse movements, 20–25 only for scrolling and animations.'
			},
			gifLoop: {
				title: 'GIF: repeat endlessly',
				text: 'On (default): the GIF starts over at the end. Off: it plays once and stops on the last picture.'
			},
			gifLimits: {
				title: 'GIF: limits',
				text: 'A GIF has no sound and only 256 colors per picture. Screen content (text, flat areas) looks clean; camera pictures, color gradients, blur and fades get grainy and large. For long or large GIFs (over 30 seconds or larger than 1280×720) the export settings show a warning.'
			},
			compatibility: {
				title: 'Compatibility',
				text: 'MP4 contains H.264 video and AAC audio, which plays almost everywhere. If your browser cannot encode H.264 at that size, it uses VP9 or AV1 – those don’t play on every device. WebM contains VP9 (otherwise AV1 or VP8) and Opus audio. If the browser can’t encode the video at all, a hint asks for a smaller resolution. GIF works in every browser.'
			},
			running: {
				title: 'During the export',
				text: 'Keep the tab open; the export runs in this tab. When it is done, you choose: “Download” saves the file through the browser, “Save in Files …” keeps the file in the browser storage (next to the project by default); pick an existing file and click “Replace” to overwrite it. The message afterwards offers “Show in Files”, which opens its folder in a new tab. After “Other settings”, “Back to result” returns to the finished file as long as the dialog is open. Hidden tracks are left out, muted tracks have no sound.'
			}
		}
	},
	shortcuts: {
		title: 'Keyboard shortcuts',
		items: {
			help: { title: 'Help', text: 'Open or close this window', keys: [['F1'], ['?']] },
			play: { title: 'Play / pause', text: 'Start or stop playback', keys: [['Space'], ['K']] },
			frame: { title: 'Step', text: 'One frame back or forward; with Shift one second', keys: [['←'], ['→'], ['Shift', '←'], ['Shift', '→']] },
			ends: { title: 'Start / end', text: 'Jump to the start or end', keys: [['Home'], ['End']] },
			split: { title: 'Split', text: 'At the playhead', keys: [['S']] },
			hold: { title: 'Hold frame', text: 'At the playhead', keys: [['F']] },
			delete: { title: 'Delete', text: 'With Shift a gap remains', keys: [['Del'], ['Shift', 'Del']] },
			undo: { title: 'Undo / redo', text: 'Last change', keys: [['Ctrl', 'Z'], ['Ctrl', 'Shift', 'Z'], ['Ctrl', 'Y']] },
			all: { title: 'Select all', text: 'All elements, while the preview or the timeline has the focus; in the media bin and the library: all entries', keys: [['Ctrl', 'A']] },
			deselect: { title: 'Deselect', text: 'Clear the selection; while placing first the first point, then the chosen command', keys: [['Esc']] },
			crop: { title: 'End cropping', text: 'The clip or image stays selected', keys: [['Esc'], ['Enter']] },
			link: { title: 'Link / unlink', text: 'Selected elements', keys: [['Ctrl', 'G'], ['Ctrl', 'Shift', 'G']] },
			track: { title: 'Track', text: 'Forward / backward; with Shift to the front / back', keys: [['Ctrl', '↑'], ['Ctrl', '↓']] },
			clipboard: { title: 'Copy / cut / paste', text: 'Selected elements; pasted at the playhead – a picture in the clipboard too, on the overview as a new project', keys: [['Ctrl', 'C'], ['Ctrl', 'X'], ['Ctrl', 'V']] },
			picture: { title: 'Copy / save picture', text: 'The picture at the playhead as PNG', keys: [['Ctrl', 'Alt', 'C'], ['Ctrl', 'Alt', 'S']] },
			format: { title: 'Bold / italic / underline', text: 'Selected text or speech bubble; while typing in it: the selected words', keys: [['Ctrl', 'B'], ['Ctrl', 'I'], ['Ctrl', 'U']] },
			nudge: { title: 'Nudge', text: 'In the preview: 1 px, with Shift 10 px', keys: [['←'], ['↑'], ['→'], ['↓']] },
			cycle: { title: 'Next element', text: 'In the preview: front to back under the playhead; with Shift backwards', keys: [['Tab'], ['Shift', 'Tab']] },
			free: { title: 'Snapping', text: 'While dragging: the opposite of the “Snap” switch', keys: [['Alt']] },
			axis: { title: 'One direction', text: 'While moving in the preview; at a corner: keep the proportions', keys: [['Shift']] },
			scaleText: { title: 'Scale the font', text: 'While dragging a handle of a text box or speech bubble', keys: [['K']] },
			zoom: { title: 'Timeline zoom', text: 'In the timeline', keys: [['Ctrl', 'Mouse wheel']] },
			editText: { title: 'Edit text', text: 'Type into the selected text or speech bubble on the preview; Esc puts back what was there', keys: [['Enter'], ['F2']] },
			ribbon: { title: 'Ribbon', text: 'Collapse or expand the ribbon; Alt or F10 show its access keys', keys: [['Ctrl', 'F1'], ['Alt'], ['F10']] },
			entries: { title: 'Media bin and library', text: 'Insert the selected entries, rename an entry, delete or remove them', keys: [['Enter'], ['F2'], ['Del']] }
		}
	}
} satisfies HelpContent;

export default help;
