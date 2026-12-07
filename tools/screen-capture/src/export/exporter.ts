import {
	AudioBufferSink,
	AudioBufferSource,
	CanvasSink,
	CanvasSource,
	canEncodeVideo,
	getFirstEncodableVideoCodec,
	Mp4OutputFormat,
	Output,
	Quality,
	StreamTarget,
	WebMOutputFormat,
	type Input,
	type InputVideoTrack,
	type WrappedCanvas
} from 'mediabunny';
import { sourceCrop, visibleAt } from '#lib/media/content.js';
import { openInput, pickAudioCodec } from '#lib/media/media.js';
import type { Project, VideoClip } from '#lib/project/types.js';
import { renderFrame, type Frame } from '#lib/render/compositor.js';
import { fontsOf, loadFont } from '#lib/render/fonts.svelte.js';
import { loadPictures, setImageProject } from '#lib/render/images.svelte.js';
import { clearExports, exportWritable, mediaAccess } from '#lib/storage/store.js';
import { clipsAt, clipsOf, duration, fadeAlpha, fadeEdges, itemEnd, sourceTime, trackState } from '#lib/timeline/ops.js';
import type { GifReply, GifRequest } from './gif';
import {
	AUDIO_CODECS,
	frameDelay,
	gifSize,
	outputSize,
	VIDEO_CODECS,
	videoBitrate,
	type ExportSettings
} from './settings';
import { m } from '#lib/i18n/index.js';
import { IMAGE_FORMATS } from '@in-browser/graphics/image-formats.js';
import { playlistThumbnail, writePlaylist } from '@in-browser/jwl/playlist.js';

const SAMPLE_RATE = 48_000;
const CHANNELS = 2;
/** Audio is mixed in windows of this length (seconds) to keep memory usage low. */
const AUDIO_WINDOW = 5;

export interface ExportProgress {
	/** 0…1 */
	progress: number;
	phase: 'video' | 'finalizing';
}

export class ExportCanceledError extends Error {
	constructor() {
		super(m.export.canceled);
	}
}

/** Checks up front whether the browser can encode these settings. Returns an error message or null. */
export async function checkEncodable(project: Project, settings: ExportSettings): Promise<string | null> {
	if (settings.format === 'gif' || settings.format === 'picture') return null;
	const { width, height } = outputSize(settings, project.width, project.height);
	const quality = new Quality({ bitrate: videoBitrate(settings, width, height) });
	const codec = await getFirstEncodableVideoCodec(VIDEO_CODECS[settings.format === 'webm' ? 'webm' : 'mp4'], { width, height, quality });
	if (!codec) return m.export.cannotEncode(width, height);
	if (!(await canEncodeVideo(codec, { width, height, quality, frameRate: settings.fps }))) {
		return m.export.frameRateUnsupported(width, height);
	}
	return null;
}

/**
 * Renders the timeline frame-accurately into a video (MP4/WebM), GIF or JW Library playlist file in the OPFS – or
 * the picture at `at` (seconds) – and returns it.
 */
export async function exportProject(
	project: Project,
	settings: ExportSettings,
	onProgress: (p: ExportProgress) => void,
	signal: AbortSignal,
	at = 0
): Promise<File> {
	const total = duration(project.timeline);
	if (total <= 0) throw new Error(m.export.emptyTimeline);
	const checkAbort = () => {
		if (signal.aborted) throw new ExportCanceledError();
	};

	// Canvas text only uses fonts that are already loaded
	await loadFont(...fontsOf(project.timeline.items));
	// Likewise own images and icons
	setImageProject(project.id, project.images);
	await loadPictures(project.timeline.items);

	const media = openMedia(project);
	try {
		if (settings.format === 'picture') return await exportPicture(project, settings, media, Math.min(at, total));
		if (settings.format === 'playlist') return await exportPlaylist(project, settings, media, total, onProgress, checkAbort, signal);
		return settings.format === 'gif'
			? await exportGif(project, settings, media, onProgress, checkAbort)
			: await exportVideo(project, settings, media, total, onProgress, checkAbort);
	} finally {
		media.dispose();
	}
}

const sourceOf = (project: Project, sourceId: string) => project.sources.find((s) => s.id === sourceId);

const fileName = (project: Project, extension: string) =>
	`${project.name.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'video'}.${extension}`;

/** Input files and video tracks per source, shared by the video and audio loops */
interface Media {
	input(sourceId: string): Promise<Input>;
	videoTrack(sourceId: string): Promise<InputVideoTrack>;
	dispose(): void;
}

function openMedia(project: Project): Media {
	const inputs = new Map<string, Input>();
	const tracks = new Map<string, InputVideoTrack>();
	const input = async (sourceId: string) => {
		let input = inputs.get(sourceId);
		if (!input) {
			const source = sourceOf(project, sourceId);
			if (!source) throw new Error(m.export.missingSource);
			input = openInput(await mediaAccess(project.id, source.file));
			inputs.set(sourceId, input);
		}
		return input;
	};
	return {
		input,
		async videoTrack(sourceId) {
			let track = tracks.get(sourceId);
			if (!track) {
				track = (await (await input(sourceId)).getPrimaryVideoTrack()) ?? undefined;
				if (!track) throw new Error(m.export.noVideoTrack);
				tracks.set(sourceId, track);
			}
			return track;
		},
		dispose: () => inputs.forEach((input) => input.dispose())
	};
}

/**
 * Draws every frame of the timeline into `ctx` and hands it over to `onFrame` (frame index,
 * time). The same for every format.
 */
async function renderFrames(
	project: Project,
	media: Media,
	ctx: OffscreenCanvasRenderingContext2D,
	fps: number,
	checkAbort: () => void,
	onFrame: (k: number, t: number) => Promise<void>
) {
	const { width, height } = ctx.canvas;
	const totalFrames = frameCount(project, fps);
	const toFrame = (wrapped: WrappedCanvas | null): Frame | null =>
		wrapped && { image: wrapped.canvas, width: wrapped.canvas.width, height: wrapped.canvas.height };
	// One decoder per visible clip: video clips deliver their frames in order, freeze clips once
	interface Stream {
		frames?: AsyncGenerator<WrappedCanvas | null>;
		current: Frame | null;
	}
	const streams = new Map<string, Stream>();
	const timeline = project.timeline;
	try {
		for (let k = 0; k < totalFrames; k++) {
			checkAbort();
			const t = k / fps;
			// Only clips with a picture on visible tracks
			const active = clipsAt(timeline, t).filter(
				(c) => sourceOf(project, c.sourceId)?.hasVideo && !trackState(timeline, c.track).hidden
			);
			for (const [id, stream] of streams) {
				if (active.some((c) => c.id === id)) continue;
				await stream.frames?.return(undefined);
				streams.delete(id);
			}
			const frames = new Map<string, Frame>();
			for (const clip of active) {
				const src = sourceOf(project, clip.sourceId);
				let stream = streams.get(clip.id);
				if (!stream) {
					// Resized window recordings: only the area of the largest window
					const crop = src?.crop ? sourceCrop(src) : undefined;
					const sink = new CanvasSink(await media.videoTrack(clip.sourceId), { poolSize: 2, crop });
					if (clip.type === 'freeze') {
						stream = { current: toFrame(await sink.getCanvas(clip.at)) };
					} else {
						// Global frame indices from now on whose time falls within this clip
						const last = Math.min(Math.ceil(itemEnd(clip) * fps - 1e-6), totalFrames);
						const timestamps = Array.from({ length: Math.max(last - k, 1) }, (_, j) =>
							sourceTime(clip, (k + j) / fps)
						);
						stream = { frames: sink.canvasesAtTimestamps(timestamps), current: null };
					}
					streams.set(clip.id, stream);
				}
				if (stream.frames) {
					const next = await stream.frames.next();
					if (!next.done) stream.current = toFrame(next.value) ?? stream.current;
				}
				const visible = src && visibleAt(src, sourceTime(clip, t));
				if (stream.current) frames.set(clip.id, visible ? { ...stream.current, visible, anchor: clip.anchor } : stream.current);
			}
			renderFrame(ctx, width, height, { t, timeline, background: project.background, frames });
			await onFrame(k, t);
		}
	} finally {
		for (const stream of streams.values()) await stream.frames?.return(undefined);
	}
}

/**
 * Draws the timeline at `t` into `ctx` – what the video shows at that moment; `fades: false` draws every element
 * fully, as the stopped preview does
 */
async function renderStill(project: Project, media: Media, ctx: OffscreenCanvasRenderingContext2D, t: number, fades = true) {
	const { width, height } = ctx.canvas;
	const timeline = project.timeline;
	const frames = new Map<string, Frame>();
	const active = clipsAt(timeline, t).filter((c) => sourceOf(project, c.sourceId)?.hasVideo && !trackState(timeline, c.track).hidden);
	for (const clip of active) {
		const src = sourceOf(project, clip.sourceId);
		const crop = src?.crop ? sourceCrop(src) : undefined;
		const sink = new CanvasSink(await media.videoTrack(clip.sourceId), { poolSize: 1, crop });
		const wrapped = await sink.getCanvas(clip.type === 'freeze' ? clip.at : sourceTime(clip, t));
		if (!wrapped) continue;
		const frame: Frame = { image: wrapped.canvas, width: wrapped.canvas.width, height: wrapped.canvas.height };
		const visible = src && visibleAt(src, sourceTime(clip, t));
		frames.set(clip.id, visible ? { ...frame, visible, anchor: clip.anchor } : frame);
	}
	renderFrame(ctx, width, height, { t, timeline, background: project.background, frames, ...(fades ? {} : { fades: false }) });
}

/**
 * The picture at `t` as PNG in the project's size, every element fully visible (no fades, as the stopped preview
 * shows it) – for “Copy picture” and “Save picture”
 */
export async function renderPicture(project: Project, t: number): Promise<Blob> {
	await loadFont(...fontsOf(project.timeline.items));
	setImageProject(project.id, project.images);
	await loadPictures(project.timeline.items);
	const media = openMedia(project);
	try {
		const canvas = new OffscreenCanvas(project.width, project.height);
		// PNG keeps a see-through background
		const ctx = canvas.getContext('2d');
		if (!ctx) throw new Error(m.export.noCanvas);
		await renderStill(project, media, ctx, Math.max(0, Math.min(t, duration(project.timeline))), false);
		return await canvas.convertToBlob({ type: 'image/png' });
	} finally {
		media.dispose();
	}
}

/** The picture at `t` as PNG, JPEG or WebP, in the chosen resolution */
async function exportPicture(project: Project, settings: ExportSettings, media: Media, t: number): Promise<File> {
	const { width, height } = outputSize(settings, project.width, project.height);
	const canvas = new OffscreenCanvas(width, height);
	// PNG and WebP keep a see-through background, JPEG shows it black
	const ctx = canvas.getContext('2d', { alpha: settings.picture !== 'jpeg' });
	if (!ctx) throw new Error(m.export.noCanvas);
	await renderStill(project, media, ctx, t);
	const format = IMAGE_FORMATS[settings.picture];
	const blob = await canvas.convertToBlob({ type: format.type, quality: settings.picture === 'png' ? undefined : 0.92 });
	await clearExports();
	const { writable, getFile } = await exportWritable(fileName(project, format.ext));
	await writable.write(blob);
	await writable.close();
	return getFile();
}

/** The video as MP4 in a JW Library playlist of one item (its thumbnail: the first picture) */
async function exportPlaylist(
	project: Project,
	settings: ExportSettings,
	media: Media,
	total: number,
	onProgress: (p: ExportProgress) => void,
	checkAbort: () => void,
	signal: AbortSignal
): Promise<File> {
	// The video is most of the work; packing copies it once more
	const video = await exportVideo(project, { ...settings, format: 'mp4' }, media, total, (p) => onProgress({ progress: p.progress * 0.8, phase: 'video' }), checkAbort);
	const small = outputSize({ height: 0, scale: 25 }, project.width, project.height);
	const canvas = new OffscreenCanvas(small.width, small.height);
	const ctx = canvas.getContext('2d', { alpha: false });
	if (!ctx) throw new Error(m.export.noCanvas);
	await renderStill(project, media, ctx, 0);
	const thumbnail = await playlistThumbnail(canvas, canvas.width, canvas.height, project.background);
	checkAbort();
	const { writable, getFile } = await exportWritable(fileName(project, 'jwlplaylist'));
	await writePlaylist(
		{
			name: project.name,
			items: [{ label: project.name, media: new File([video], video.name, { type: 'video/mp4' }), name: video.name, kind: 'video', seconds: total, endAction: settings.endAction, thumbnail }]
		},
		writable,
		{ signal, onprogress: (done, all) => onProgress({ progress: 0.8 + (0.2 * done) / Math.max(all, 1), phase: 'finalizing' }) }
	);
	return getFile();
}

const frameCount = (project: Project, fps: number) => Math.max(1, Math.round(duration(project.timeline) * fps));

/** MP4 or WebM; video and audio run in parallel so the muxer can interleave them. */
async function exportVideo(
	project: Project,
	settings: ExportSettings,
	media: Media,
	total: number,
	onProgress: (p: ExportProgress) => void,
	checkAbort: () => void
): Promise<File> {
	const format = settings.format === 'webm' ? 'webm' : 'mp4';
	const { width, height } = outputSize(settings, project.width, project.height);
	const bitrate = videoBitrate(settings, width, height);
	const videoCodec = await getFirstEncodableVideoCodec(VIDEO_CODECS[format], {
		width,
		height,
		quality: new Quality({ bitrate })
	});
	if (!videoCodec) throw new Error(m.export.cannotEncode(width, height));

	const audible = (track: number) => {
		const state = trackState(project.timeline, track);
		return !state.muted && !state.hidden;
	};
	// Freeze clips are silent
	const audioClips = clipsOf(project.timeline).filter(
		(c): c is VideoClip =>
			c.type === 'video' &&
			!!sourceOf(project, c.sourceId)?.hasAudio &&
			audible(c.track) &&
			(c.volume ?? 1) > 0
	);
	const withAudio = settings.audioKbps > 0 && audioClips.length > 0;
	const audioCodec = withAudio ? await pickAudioCodec(AUDIO_CODECS[format]) : null;

	await clearExports();
	const { writable, getFile } = await exportWritable(fileName(project, format));

	const canvas = new OffscreenCanvas(width, height);
	const ctx = canvas.getContext('2d', { alpha: false });
	if (!ctx) throw new Error(m.export.noCanvas);

	const output = new Output({
		format: format === 'webm' ? new WebMOutputFormat() : new Mp4OutputFormat({ fastStart: false }),
		target: new StreamTarget(writable, { chunked: true })
	});
	const videoSource = new CanvasSource(canvas, {
		codec: videoCodec,
		quality: new Quality({ bitrate }),
		keyFrameInterval: 2
	});
	output.addVideoTrack(videoSource, { frameRate: settings.fps });
	const audioSource = audioCodec
		? new AudioBufferSource({
				codec: audioCodec,
				quality: new Quality({ bitrate: settings.audioKbps * 1000 })
			})
		: null;
	if (audioSource) output.addAudioTrack(audioSource);

	const totalFrames = frameCount(project, settings.fps);
	const totalSamples = Math.round(total * SAMPLE_RATE);
	let framesDone = 0;
	let samplesDone = 0;
	const report = () => {
		const v = framesDone / totalFrames;
		const progress = audioSource ? (v + samplesDone / totalSamples) / 2 : v;
		onProgress({ progress: Math.min(progress, 1), phase: 'video' });
	};

	async function renderVideo() {
		await renderFrames(project, media, ctx!, settings.fps, checkAbort, async (_, t) => {
			await videoSource.add(t, 1 / settings.fps);
			framesDone++;
			if (framesDone % 10 === 0) report();
		});
		videoSource.close();
	}

	async function renderAudio() {
		if (!audioSource) return;
		const sinks = new Map<string, AudioBufferSink | null>();
		const audioSink = async (sourceId: string) => {
			if (!sinks.has(sourceId)) {
				const track = await (await media.input(sourceId)).getPrimaryAudioTrack();
				sinks.set(sourceId, track && (await track.canDecode()) ? new AudioBufferSink(track) : null);
			}
			return sinks.get(sourceId) ?? null;
		};
		for (let s = 0; s < totalSamples; s += AUDIO_WINDOW * SAMPLE_RATE) {
			checkAbort();
			const length = Math.min(AUDIO_WINDOW * SAMPLE_RATE, totalSamples - s);
			const t0 = s / SAMPLE_RATE;
			const t1 = (s + length) / SAMPLE_RATE;
			// All clips with audio that fall into this window
			const parts: AudioPart[] = [];
			for (const clip of audioClips) {
				const from = Math.max(t0, clip.start);
				const to = Math.min(t1, itemEnd(clip));
				if (to <= from) continue;
				const sink = await audioSink(clip.sourceId);
				if (sink) {
					// Volume over time: linear between the window bounds and the fade edges inside it
					const end = itemEnd(clip);
					const gain = (t: number) => (clip.volume ?? 1) * fadeAlpha(t, clip.start, end, clip.fadeIn, clip.fadeOut);
					const edges = fadeEdges(clip.start, end, clip.fadeIn, clip.fadeOut).filter((t) => t > from && t < to);
					parts.push({
						sink,
						srcStart: sourceTime(clip, from),
						srcEnd: sourceTime(clip, to),
						offset: from - t0,
						gain: [from, ...edges, to].map((t) => ({ time: t - t0, value: gain(t) }))
					});
				}
			}
			await audioSource.add(await mixWindow(parts, length));
			samplesDone += length;
			report();
		}
		audioSource.close();
	}

	try {
		await output.start();
		await Promise.all([renderVideo(), renderAudio()]);
		checkAbort();
		onProgress({ progress: 1, phase: 'finalizing' });
		await output.finalize();
	} catch (e) {
		await output.cancel().catch((e) => console.warn('[screen-capture]', e));
		throw e;
	}
	return getFile();
}

/** GIF without audio; the frames are encoded in a worker so the page stays responsive. */
async function exportGif(
	project: Project,
	settings: ExportSettings,
	media: Media,
	onProgress: (p: ExportProgress) => void,
	checkAbort: () => void
): Promise<File> {
	const { width, height } = gifSize(settings, project.width, project.height);
	const fps = settings.gifFps;
	const canvas = new OffscreenCanvas(width, height);
	const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
	if (!ctx) throw new Error(m.export.noCanvas);

	await clearExports();
	const { writable, getFile } = await exportWritable(fileName(project, 'gif'));
	const encoder = gifWorker();
	// The bytes are written in order; at most two frames wait in the worker
	let writing = Promise.resolve();
	const pending: Promise<void>[] = [];
	const queue = (request: GifRequest, transfer: Transferable[] = []) => {
		const done = encoder.send(request, transfer).then((bytes) => {
			if (bytes) writing = writing.then(() => writable.write(bytes));
			return writing;
		});
		// Awaited below; on cancel the rest is dropped
		done.catch((e) => console.warn('[screen-capture]', e));
		pending.push(done);
	};

	const totalFrames = frameCount(project, fps);
	try {
		queue({ type: 'start', width, height, loop: settings.gifLoop });
		await renderFrames(project, media, ctx, fps, checkAbort, async (k) => {
			const { data } = ctx.getImageData(0, 0, width, height);
			queue({ type: 'frame', rgba: data.buffer, delay: frameDelay(k, fps) }, [data.buffer]);
			while (pending.length > 2) await pending.shift();
			if (k % 10 === 0) onProgress({ progress: Math.min(k / totalFrames, 1), phase: 'video' });
		});
		onProgress({ progress: 1, phase: 'finalizing' });
		queue({ type: 'finish' });
		for (const done of pending) await done;
		checkAbort();
		await writable.close();
	} catch (e) {
		await writable.abort().catch((e) => console.warn('[screen-capture]', e));
		throw e;
	} finally {
		encoder.terminate();
	}
	return getFile();
}

/** The GIF worker (`gif.worker.ts`); it answers the requests in order. */
function gifWorker() {
	const worker = new Worker(new URL('./gif.worker.ts', import.meta.url), { type: 'module' });
	const waiting: { resolve: (bytes: Uint8Array<ArrayBuffer> | null) => void; reject: (e: Error) => void }[] = [];
	let failed: Error | null = null;
	const fail = (error: Error) => {
		failed ??= error;
		waiting.splice(0).forEach((w) => w.reject(error));
	};
	worker.onmessage = (event: MessageEvent<GifReply>) => {
		const reply = event.data;
		const next = waiting.shift();
		if (reply.type === 'error') next?.reject(new Error(reply.message));
		else next?.resolve(reply.bytes);
	};
	worker.onerror = (event) => {
		event.preventDefault();
		console.error(event);
		fail(new Error(m.export.gifFailed));
	};
	return {
		send: (request: GifRequest, transfer: Transferable[]) =>
			new Promise<Uint8Array<ArrayBuffer> | null>((resolve, reject) => {
				if (failed) return reject(failed);
				waiting.push({ resolve, reject });
				worker.postMessage(request, transfer);
			}),
		terminate() {
			worker.terminate();
			fail(new ExportCanceledError());
		}
	};
}

interface AudioPart {
	sink: AudioBufferSink;
	/** Source range in seconds */
	srcStart: number;
	srcEnd: number;
	/** Start within the window in seconds */
	offset: number;
	/** Volume 0…1 over time (seconds within the window), linear in between */
	gain: { time: number; value: number }[];
}

/**
 * Returns exactly `length` samples (48 kHz, stereo) with all parts mixed. Web Audio handles
 * resampling and channel mixing; parts without audio stay silent.
 */
async function mixWindow(parts: AudioPart[], length: number): Promise<AudioBuffer> {
	const context = new OfflineAudioContext(CHANNELS, length, SAMPLE_RATE);
	for (const { sink, srcStart, srcEnd, offset, gain } of parts) {
		const volume = context.createGain();
		volume.gain.setValueAtTime(gain[0].value, gain[0].time);
		for (const { time, value } of gain.slice(1)) volume.gain.linearRampToValueAtTime(value, time);
		volume.connect(context.destination);
		// Start a little earlier so the buffer that reaches into the range is definitely included.
		for await (const { buffer, timestamp, duration } of sink.buffers(Math.max(0, srcStart - 0.2), srcEnd)) {
			const skip = Math.max(0, srcStart - timestamp);
			const play = Math.min(duration - skip, srcEnd - Math.max(timestamp, srcStart));
			if (play <= 0) continue;
			const node = context.createBufferSource();
			node.buffer = buffer;
			node.connect(volume);
			node.start(offset + Math.max(0, timestamp - srcStart), skip, play);
		}
	}
	return context.startRendering();
}
