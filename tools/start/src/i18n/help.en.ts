// Help texts of the tool Start Page (English leads; `help.de.ts` must have the same keys): the help window of the tool
// and the page `/help/start`. Describe what users see and do.

import type { HelpContent } from '@in-browser/brand/help.js';

const help = {
	start: {
		title: 'Your start page',
		items: {
			what: {
				title: 'What the start page is for',
				text: 'The start page collects what you want to see first: your links, your favourite tools of the suite, searches, news feeds, the weather, the documents you opened last, a folder of your files, pictures, videos or music, a note and the state of your devices. Each of these is a widget. Widgets, their places and your pages are kept with your files in a hidden folder, so your other devices show the same start page (see the help on syncing). Only “Recently opened” shows what was opened on the device you are using.',
				link: { href: '/help/sync', label: 'Sync between devices' }
			},
			home: {
				title: 'As the start page of your browser',
				text: 'Open the start page, copy its address from the address bar and enter it in your browser’s settings: in Chrome and Edge under “On startup” → “Open a specific page” (and for the home button under “Appearance”), in Firefox under “Home” → “Homepage and new windows” → “Custom URLs”, in Safari under “General” → “Homepage”. A new tab keeps the browser’s own page – browsers let only extensions change it. Each page of your start page has its own address: open the page first, then copy the address. Without one, the start page opens with this device’s default page (see “Pages”). The ribbon starts collapsed here, so the widgets get the room; a click on a tab opens its commands, the arrow at the right keeps it open – on this device, for the start page only.'
			}
		}
	},
	layout: {
		title: 'Arranging widgets',
		items: {
			add: {
				title: 'Adding widgets',
				text: '“Add widget” (tab “Start”) offers every kind. A new widget goes below the others, a third of the page wide, where there is the most room; links, tools, searches, feeds, the weather, a folder and media open their settings right away. A new note gets its file at once.'
			},
			select: {
				title: 'Selecting',
				text: 'A click on a widget’s head selects it: the tab “Widget” shows its commands, the same as its menu (right click, a long press or ⋯). A click on links or text inside a widget doesn’t change the selection. A second click on the head, a click on the free area or Esc ends it.',
				keys: [['Esc']]
			},
			move: {
				title: 'Moving',
				text: 'Every widget has its place in a grid; nothing overlaps, and everything moves up as far as it can, so there are no gaps. With a mouse, drag a widget by its head: it moves along cell by cell, and the others make room right away – what you see when you let go is what is kept. Moved up, a widget passes another one once its top passes the other’s middle, moved down once its bottom does – so it reaches the very top too; dropped into free space, it moves up below the last widget there. Near the top or bottom edge the page scrolls along. Without a mouse: “Move up” and “Move down” pass the widget above or below it, “Move left” and “Move right” take it a twelfth of the page to the side, “Move to page” onto another page.',
				keys: [['Alt', '↑'], ['Alt', '↓'], ['Alt', '←'], ['Alt', '→']]
			},
			size: {
				title: 'Width and height',
				text: 'With a mouse, drag the corner at the bottom right: the width changes in twelfths of the page and the height in fine steps of 8 pixels as you drag, and what is in the way moves down. A widget whose content doesn’t fit scrolls inside. In the tab “Widget” or the menu: “Width” (“A quarter”, “A third”, “Half”, “Two thirds”, “Three quarters”, “Full width”) and “Height”.',
				options: {
					fit: { label: '“Fit to content”', text: 'Measures what the widget shows now and makes it just as high. Content that grows later (new feed entries) scrolls.' },
					steps: { label: '“Small”, “Medium”, “Large”, “Extra large”', text: 'Fixed heights, the same on every device – for widgets beside each other that should end at the same line.' }
				},
				tip: 'Give lists that grow (feeds, a folder) a fixed height and let them scroll; fit short widgets (a search, a note with a few lines) to their content.'
			},
			phone: {
				title: 'On a phone',
				text: 'On a phone or in a narrow window all widgets lie in one column, in reading order of the wide page (top to bottom, left to right). There is no dragging: “Move up” and “Move down” pass the neighbour in that order, “Move left” and “Move right” are off, and widths don’t apply.'
			},
			pages: {
				title: 'Pages',
				text: 'A start page can have several pages, for example “News” and “Work”, each with its own widgets and density. “Pages” (tab “Start”) lists them and has “Default on this device”, “New page”, “Rename page …” and “Remove page”; removing takes its widgets along – “Undo” in the message brings everything back. The default page carries the house in the list. With more than one page, its name stands in the header and in the footer, where a click opens the list too.',
				tip: '“Default on this device” makes the page shown this device’s default: the start page opens with it – on this device only, even when several devices share one browser profile. Until you choose one, the first page is the default; when the default page is removed, the first one is again. Use it for a work page on the office computer and a news page at home.',
				keys: [['Ctrl', 'Page Up'], ['Ctrl', 'Page Down']]
			},
			remove: {
				title: 'Removing',
				text: '“Remove” (tab “Widget” or the menu) takes a widget away at once – “Undo” in the message brings it back where it was.',
				keys: [['Del']]
			}
		}
	},
	views: {
		title: 'Views and density',
		items: {
			views: {
				title: 'How a widget shows its content',
				text: '“View” (tab “Widget” or the widget’s menu) offers what fits the widget: links as rows, in columns or as tiles; tools as tiles or rows; feeds with text, as titles only (each with its time today, else its day), with pictures or as tiles; recently opened documents and a folder as a list or tiles; the state of the suite and the weather detailed or compact; a search with one field, one field per search, or the fields side by side; media with the picture or compact (only the name and the controls). Every widget keeps its own view, on all your devices.',
				options: {
					wrap: { label: '“Wrap text”', text: 'Below the views, for feeds, links, tools, recently opened documents, a folder and media (the name of the music, and its compact view). On: titles and names are shown in full, over as many lines as they need – the widget scrolls more. Off: they are cut to one line (two or three in some views). On by default for feeds, off for the others. A feed entry’s text stays shortened either way.' }
				},
				tip: 'Turn “Wrap text” on where you miss the end of a name, above all on a phone or tablet, where no pointer can show the rest.'
			},
			density: {
				title: 'Density',
				text: '“Density” (tab “Start”) sets for the whole page how close its widgets are: the padding inside each widget, the size of its head and the rows in it. Every page keeps its own, on all your devices.',
				options: {
					compact: { label: '“Compact”', text: 'Lower rows, smaller symbols; lists leave out second lines such as a document’s folder or a feed entry’s source. What the view is for stays: a feed’s text is shortened to one line, never left out.' },
					normal: { label: '“Normal” (default)', text: 'Rows with their details.' },
					roomy: { label: '“Roomy”', text: 'More space and larger symbols – easier to tap and to read from a distance.' }
				},
				tip: 'Compact for a page full of lists on a large screen, roomy for a page of a few links you tap on a tablet.'
			}
		}
	},
	widgets: {
		title: 'Widgets',
		items: {
			links: {
				title: 'Links',
				text: 'Each link has a symbol and a color; it opens in a new tab. In the settings, “Add link” adds one: a name (without one the address’s host is shown), the address (only web addresses, https:// or http://), the color with the small swatch next to the symbol – the suite’s color field: your palette, colors used lately and in this widget, or any color –, and with a click on the symbol one from the icon sets (“No symbol” above them takes it away). Links have symbols instead of site icons: the start page doesn’t ask every linked site each time it opens.'
			},
			tools: {
				title: 'Tools',
				text: 'Your favourite tools of the suite, each with its icon and name; a click opens the tool in this tab (a middle click in a new one). A new widget starts with the tools used last on this device. In the settings, “Add tool” opens the list of the suite’s tools (those already there are greyed out), the arrow moves one up, the bin takes it out.'
			},
			search: {
				title: 'Search',
				text: 'Type a term and press Enter: the results open in a new tab, and the field is emptied for the next one. With one field, the buttons below it choose the search – a click with a term typed searches with it at once. Nothing leaves the browser before you press Enter (no suggestions while typing). “Fields side by side” puts as many fields in a row as the widget’s width holds and wraps the rest – handy for a few searches in a wide widget; for many searches in a narrow one, “One field” takes the least room. In the settings, “Add search” opens a list: Google, DuckDuckGo, Bing, Ecosia, Wikipedia (in your browser’s language), YouTube, OpenStreetMap and GitHub (those already there are greyed out), and below them “Own search …” for any site with a search – with a name, its address, a color (the swatch next to the symbol) and a symbol.',
				tip: 'For your own search, search for “test” on the site, copy the address of the results and put %s where “test” stands – for example https://example.org/search?q=%s. Only addresses starting with https:// or http:// work.'
			},
			weather: {
				title: 'Weather',
				text: 'The weather of a place: today’s temperatures as a scale from the lowest to the highest with the one now set off (numbers are left out where they don’t fit), the next 24 hours – the wider the widget, the closer together, from every 8 hours to every hour – and the next days, up to seven, as many as fit side by side. In the settings, type a town or postcode, choose “Search” and pick the place; “Refresh” sets how often the forecast is fetched (every 30 minutes, every hour – the default –, every 3 or 6 hours); it applies on all your devices, and if two widgets show the same place, the shorter time counts. “Refresh” in the tab “Start” fetches it now. The detailed view also shows the wind, now, in the next hours and for each day (the day’s strongest): its force on the Beaufort scale (0 calm to 12 hurricane) and the direction it comes from; the arrow points where it blows to. The speed in km/h is in the line for now, for the others when you point at them. “Show in the detailed view” in the settings chooses what is there besides the weather now: “Next hours”, “Next days”, “Wind” and “Chance of rain” (all on by default); the compact view shows none of them. The chance of rain at the top is for the hour it is now, that of a day its highest. Temperatures in °C.',
				link: { href: '/help/hub#jobs', label: 'Who fetches it' }
			},
			recent: {
				title: 'Recently opened',
				text: 'The documents you opened last in any tool, newest first, with their folder and when you opened them; a click opens the document in its tool. Each device keeps its own list – it doesn’t travel with your files. Documents opened before this widget existed come after the others, without a time.'
			},
			folder: {
				title: 'Folder',
				text: 'Shows a folder of your files – folders first, then files. A document opens in its tool, a folder or a file no tool opens in Files. “Show in Files” at the end opens the whole folder. Choose the folder with “Choose …” in the settings.'
			},
			media: {
				title: 'Media',
				text: 'Plays the pictures, videos and music of a folder, a playlist or a single file – “Choose folder …” or “Choose file …” in the settings, with the “Picture duration” (5 seconds by default). Pictures alone run as a slideshow by themselves, without sound; videos and music start when you click play. The list starts again at its end (“Repeat”), a single file over and over; “Shuffle” mixes it. A picture or video fills the widget; its controls appear over the lower edge when you move the mouse over it or tap it, and stay while it is paused. Music shows its name with the controls always below it. The button at the right of the controls shows it on the whole screen. Its menu has “Open in Media Player” and “Show in Files”. Playing ends when you leave the start page.',
				link: { href: '/help/media-player', label: 'The Media Player' }
			},
			note: {
				title: 'Note',
				text: 'A note is a text file of your files – a new one goes to the folder “Notes” as “Note.md”, and the Text Editor opens it too (“Open with Text Editor” in the widget’s menu; “Show in Files” next to it). A Markdown file (.md) shows formatted: headings, lists, bold, links (they open in a new tab); a click into the text opens it for typing, leaving it or Esc shows it formatted again. A plain text file (.txt) is always the field. What you type is kept a moment after you stop and when you leave the field; a note changed elsewhere shows here once you aren’t typing in it. While the file is open in the Text Editor, the note only shows it. In the settings, “Choose file …” shows another file, “New file” starts an empty one; removing the widget keeps its file. HTML in the text shows as text, pictures as their description.',
				tip: 'Markdown for notes with structure (a list of tasks, headings), plain text for a scratch pad. A note of an earlier version moved into a file in “Notes” on its own.'
			},
			status: {
				title: 'State of the suite',
				text: 'How many of your devices are connected, the synced folder of this browser with a symbol for its state (a cloud with a tick: up to date; turning arrows: syncing; a warning: it needs you), how much of the browser’s storage your files take, what is in the trash and how many shares are active. A click on a line goes to where it is changed.'
			}
		}
	},
	feeds: {
		title: 'Feeds',
		items: {
			add: {
				title: 'Adding feeds',
				text: 'In the settings of a feeds widget, enter the address of an RSS or Atom feed (https://…) and choose “Add”. It is tried at once: the dialog says the feed’s name and number of entries, or why it can’t be read. A widget can show several feeds, mixed and newest first; “Entries shown” sets how many (5 to 100, 8 by default). A feed often holds only its newest 10 to 50 entries; for more, add several feeds to one widget.',
				options: {
					browser: { label: 'Fetched by this browser', text: 'Some feed servers let web pages read their feeds – those work everywhere, without anything else, while the start page is open.' },
					hub: { label: 'Fetched by your hub', text: 'Most servers keep web pages from reading their feeds (about four of five). Your hub fetches those, and the entries reach all your devices with the sync – also while no browser is open. This browser remembers which servers those are and tries them again only after 30 days (after a day if it could read the feed before), or at once when you add the feed again.' },
					none: { label: 'Neither', text: 'Without a hub such a feed stays empty, and the widget says so, with a link to the help on the hub.' }
				},
				tip: 'If the widget says “Only a hub can fetch this feed”, set up a hub on a computer that is always on – it also keeps your files in sync while your browsers are closed.',
				link: { href: '/help/hub', label: 'The hub' }
			},
			refresh: {
				title: 'How often feeds are fetched',
				text: '“Refresh” in the settings sets how often the feeds of a widget are fetched again; it applies on all your devices. If two widgets show the same feed, the shorter time counts. “Refresh” in the tab “Start” fetches all feeds now.',
				options: {
					quarter: { label: 'Every 15 minutes', text: 'News that changes by the hour. More requests to the feed server, more traffic for your hub.' },
					half: { label: 'Every 30 minutes (default)', text: 'Most news sites and blogs.' },
					rare: { label: 'Every hour, every 3 or 12 hours, daily', text: 'Blogs and sites that post now and then – the fewest requests.' }
				},
				tip: 'Choose the longest time that is still fresh enough for you: feed servers don’t change faster because they are asked more often.'
			},
			read: {
				title: 'Read entries',
				text: 'A click on an entry opens it in a new tab and shows it as read – paler, its picture too, on all your devices. “Mark all as read” (tab “Widget” or the widget’s menu) marks everything the widget’s feeds have now; “Undo” in the message takes it back. Entries that have left the feed are forgotten.'
			},
			privacy: {
				title: 'What feed servers see',
				text: 'Nothing is fetched before you add a feed. The feed’s server sees the IP address of whoever fetches it – this browser or your hub – and when. Entries are shown as plain text, formatting from feeds is left out. The views “With pictures” and “Tiles” show the pictures of the entries: your browser loads them from the feed’s servers, which then see your IP address too. “With text” and “Titles only” load no pictures.',
				tip: 'If the feed’s servers shouldn’t see your browser, choose “With text” or “Titles only”.'
			}
		}
	}
} satisfies HelpContent;

export default help;
