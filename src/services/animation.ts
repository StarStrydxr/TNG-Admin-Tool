/**
 * Anything that animates and leaves the app as a GIF or a video: an animated card, a briefing
 * film. Each supplies an `Animation` — a size, a length and a `draw(context, t)` — and this
 * module plays it in the panel, encodes it as a GIF, or records it as a video. One drawing
 * function per animation serves all three, so what plays in the app is what is written.
 *
 * Two exports, because Discord treats them differently:
 *
 * - **GIF** plays by itself the moment the post is on screen. Encoded by `media/gif.ts`, no
 *   dependency (CLAUDE.md §10).
 * - **Video** (MP4) is sharper and smaller, but sits behind a play button. Encoded **frame by
 *   frame** with WebCodecs' `VideoEncoder` at exact timestamps and wrapped by `media/mp4.ts`.
 *
 * ⚠️ Videos used to be recorded in real time with `MediaRecorder`, which stamps frames by the
 * wall clock — so the encoder starting up, a picture's first upload to the GPU, or the panel
 * re-rendering its progress line all came out as a stutter, worst in the first second (TNG Staff,
 * 28 Nov 2026). Measured in a test recording: frames 30–60 ms apart around half a second in, and
 * the opening frame repeated. Frame-by-frame encoding cannot stutter and runs faster than real
 * time. `MediaRecorder` is kept only for a machine without `VideoEncoder`, warmed up first.
 */

import { GifEncoder, buildPalette, parseHex, type Rgb } from '../media/gif';
import { muxMp4, type Mp4Sample } from '../media/mp4';

export const GIF_FPS = 20;
export const VIDEO_FPS = 30;

export interface Animation {
  /** Output size in pixels. Even, because H.264 will not encode an odd dimension. */
  readonly width: number;
  readonly height: number;
  /** Seconds, start to finish. */
  readonly total: number;
  readonly loop: boolean;
  /** Paint the frame at `t`. Must not depend on anything but `t`. */
  draw(context: CanvasRenderingContext2D, t: number): void;
  /** Moments worth sampling for the GIF palette — the colours that only appear mid-film. */
  readonly paletteTimes: readonly number[];
  /** Colours the palette must hold exactly: the theme tokens it paints with. */
  readonly fixedColours: readonly string[];
}

/** Even, because H.264 will not encode an odd dimension. */
export const even = (value: number) => Math.max(2, Math.round(value / 2) * 2);

export function frameTimes(animation: Animation, fps: number): readonly number[] {
  const count = Math.max(1, Math.round(animation.total * fps));
  const frames = Array.from({ length: count + 1 }, (_, index) => Math.min(animation.total, index / fps));
  // A loop's last frame is its first; writing both would stutter at the seam.
  return animation.loop ? frames.slice(0, -1) : frames;
}

function canvasFor(animation: Animation, readBack: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = animation.width;
  canvas.height = animation.height;
  const context = canvas.getContext('2d', readBack ? { willReadFrequently: true } : undefined);
  if (!context) throw new Error('This machine could not provide a drawing canvas.');
  return { canvas, context };
}

/**
 * Draw the moments in `paletteTimes` once before the clock starts — the frames that bring in each
 * picture and texture — so their first upload to the GPU does not land inside the first second
 * of a real-time playback as a hitch. Overdrawn at once by the real first frame.
 */
function warmUp(animation: Animation, context: CanvasRenderingContext2D): void {
  for (const t of animation.paletteTimes) animation.draw(context, t);
  animation.draw(context, 0);
}

/**
 * Play once into `canvas`, then call `onEnd`. Returns a function that stops it early.
 *
 * Driven by the clock, not by counting frames, so a slow machine drops frames rather than
 * playing in slow motion — which is also what the video does.
 */
export function playAnimation(canvas: HTMLCanvasElement, animation: Animation, onEnd: () => void): () => void {
  const context = canvas.getContext('2d');
  if (!context) {
    onEnd();
    return () => undefined;
  }
  canvas.width = animation.width;
  canvas.height = animation.height;
  warmUp(animation, context);

  let frame = 0;
  let stopped = false;
  const started = performance.now();
  const tick = (now: number) => {
    if (stopped) return;
    const t = (now - started) / 1000;
    animation.draw(context, Math.min(t, animation.total));
    if (t >= animation.total) {
      onEnd();
      return;
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
  };
}

/** Gives the page a moment to repaint between frames, so a long encode does not freeze it. */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export async function encodeGif(animation: Animation, onProgress?: (done: number) => void): Promise<Uint8Array> {
  const { context } = canvasFor(animation, true);
  const grab = (t: number) => {
    animation.draw(context, t);
    return context.getImageData(0, 0, animation.width, animation.height).data;
  };

  const samples = animation.paletteTimes.map(grab);
  const fixed = animation.fixedColours.map(parseHex).filter((value): value is Rgb => value !== null);
  const encoder = new GifEncoder({
    width: animation.width,
    height: animation.height,
    palette: buildPalette(samples, fixed),
    loop: animation.loop,
  });

  const times = frameTimes(animation, GIF_FPS);
  for (let index = 0; index < times.length; index += 1) {
    encoder.addFrame(grab(times[index]!), 100 / GIF_FPS);
    if (index % 4 === 0) {
      onProgress?.(index / times.length);
      await breathe();
    }
  }
  onProgress?.(1);
  return encoder.finish();
}

const RECORDER_TYPES = [
  { mime: 'video/mp4;codecs=avc1.42E01F', ext: 'mp4' },
  { mime: 'video/mp4', ext: 'mp4' },
  { mime: 'video/webm;codecs=vp9', ext: 'webm' },
  { mime: 'video/webm', ext: 'webm' },
] as const;

/** Baseline first: no reordered frames, and plays everywhere. Level 4.0 covers 1000×1600. */
const AVC_CODECS = ['avc1.420028', 'avc1.4d0028', 'avc1.640028'] as const;

/** About 0.3 bits a pixel a frame, capped — plenty for flat graphics and type. */
const bitrateFor = (width: number, height: number) => Math.min(12_000_000, Math.round(width * height * VIDEO_FPS * 0.3));

async function avcConfig(width: number, height: number): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  for (const codec of AVC_CODECS) {
    const config: VideoEncoderConfig = {
      codec,
      width,
      height,
      bitrate: bitrateFor(width, height),
      framerate: VIDEO_FPS,
      avc: { format: 'avc' },
    };
    try {
      if ((await VideoEncoder.isConfigSupported(config)).supported) return config;
    } catch {
      // Not this one; try the next profile.
    }
  }
  return null;
}

function recorderFormat(): { readonly mime: string; readonly ext: 'mp4' | 'webm' } | null {
  if (typeof MediaRecorder === 'undefined') return null;
  return RECORDER_TYPES.find((type) => MediaRecorder.isTypeSupported(type.mime)) ?? null;
}

/** What a video export will be written as on this machine, or null where none can be. */
export async function videoExtension(): Promise<'mp4' | 'webm' | null> {
  if (await avcConfig(1280, 720)) return 'mp4';
  return recorderFormat()?.ext ?? null;
}

const copyBytes = (source: AllowSharedBufferSource): Uint8Array =>
  ArrayBuffer.isView(source)
    ? new Uint8Array(source.buffer, source.byteOffset, source.byteLength).slice()
    : new Uint8Array(source).slice();

/** Every frame drawn at its exact time and encoded with that time: nothing can stutter. */
async function encodeFrames(
  animation: Animation,
  config: VideoEncoderConfig,
  onProgress?: (done: number) => void,
): Promise<Uint8Array> {
  const { canvas, context } = canvasFor(animation, false);
  const timescale = VIDEO_FPS * 1000;
  const samples: Mp4Sample[] = [];
  let avcC: Uint8Array | null = null;
  let failure: unknown = null;

  const encoder = new VideoEncoder({
    output: (chunk, metadata) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      const description = metadata?.decoderConfig?.description;
      if (description && !avcC) avcC = copyBytes(description);
      samples.push({ data, keyframe: chunk.type === 'key', pts: Math.round((chunk.timestamp * timescale) / 1e6) });
    },
    error: (error) => {
      failure = error;
    },
  });
  encoder.configure(config);

  const times = frameTimes(animation, VIDEO_FPS);
  try {
    for (let index = 0; index < times.length; index += 1) {
      animation.draw(context, times[index]!);
      const frame = new VideoFrame(canvas, {
        timestamp: Math.round((index * 1e6) / VIDEO_FPS),
        duration: Math.round(1e6 / VIDEO_FPS),
      });
      // A keyframe every two seconds, so a player can seek.
      encoder.encode(frame, { keyFrame: index % (VIDEO_FPS * 2) === 0 });
      frame.close();
      if (failure) throw failure;
      while (encoder.encodeQueueSize > 6) await breathe();
      if (index % 6 === 0) {
        onProgress?.(index / times.length);
        await breathe();
      }
    }
    await encoder.flush();
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }
  if (failure) throw failure;
  if (!avcC) throw new Error('The video encoder did not describe its output.');
  onProgress?.(1);
  return muxMp4({
    width: animation.width,
    height: animation.height,
    timescale,
    frameDuration: 1000,
    avcC,
    samples,
  });
}

/**
 * Write the animation as a video: frame by frame through WebCodecs where the machine has it, which
 * is every current WebView2; recorded in real time with `MediaRecorder` only where it does not.
 */
export async function recordVideo(
  animation: Animation,
  onProgress?: (done: number) => void,
): Promise<{ readonly bytes: Uint8Array; readonly ext: 'mp4' | 'webm' }> {
  const config = await avcConfig(animation.width, animation.height);
  if (config) return { bytes: await encodeFrames(animation, config, onProgress), ext: 'mp4' };
  return recordRealTime(animation, onProgress);
}

/**
 * The fallback: record a playing canvas. Warmed up first, and the progress line moved only every
 * two per cent — re-rendering the panel every frame was itself one of the things that stuttered.
 */
async function recordRealTime(
  animation: Animation,
  onProgress?: (done: number) => void,
): Promise<{ readonly bytes: Uint8Array; readonly ext: 'mp4' | 'webm' }> {
  const format = recorderFormat();
  if (!format) throw new Error('This machine cannot record video. The GIF export still works.');

  const { canvas, context } = canvasFor(animation, false);
  warmUp(animation, context);
  const stream = canvas.captureStream(VIDEO_FPS);
  const recorder = new MediaRecorder(stream, { mimeType: format.mime, videoBitsPerSecond: 10_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };
  const stopped = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  recorder.start(250);
  // Let the recorder's encoder start before the clock does, so the opening is not what it eats.
  await new Promise((resolve) => setTimeout(resolve, 300));
  const started = performance.now();
  let reported = -1;
  await new Promise<void>((resolve) => {
    const tick = (now: number) => {
      const t = (now - started) / 1000;
      animation.draw(context, Math.min(t, animation.total));
      const step = Math.floor(Math.min(1, t / animation.total) * 50);
      if (step !== reported) {
        reported = step;
        onProgress?.(step / 50);
      }
      if (t >= animation.total + 0.15) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  recorder.stop();
  await stopped;
  stream.getTracks().forEach((track) => track.stop());

  const blob = new Blob(chunks, { type: format.mime });
  return { bytes: new Uint8Array(await blob.arrayBuffer()), ext: format.ext };
}
