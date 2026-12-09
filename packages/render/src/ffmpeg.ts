import { spawn } from 'node:child_process';

export class FfmpegError extends Error {
  constructor(
    message: string,
    readonly stderr: string,
  ) {
    super(message);
    this.name = 'FfmpegError';
  }
}

export interface ProcessResult {
  stdout: string;
  stderr: string;
  wallSeconds: number;
}

/** Runs a binary, killing it if the signal aborts. Rejects with the stderr tail on a non-zero exit. */
export function run(
  bin: string,
  args: readonly string[],
  signal?: AbortSignal,
  options: { env?: NodeJS.ProcessEnv } = {},
): Promise<ProcessResult> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new FfmpegError(`${bin} aborted before start`, ''));
    const started = performance.now();
    const child = spawn(bin, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: process.platform !== 'win32',
      env: options.env ?? process.env,
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
      if (stderr.length > 200_000) stderr = stderr.slice(-100_000);
    });
    const onAbort = () => {
      if (!child.pid) return;
      try {
        if (process.platform === 'win32') child.kill('SIGKILL');
        else process.kill(-child.pid, 'SIGKILL');
      } catch {
        /* Process already exited. */
      }
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    child.on('error', (error) => {
      signal?.removeEventListener('abort', onAbort);
      reject(new FfmpegError(`${bin} failed to start: ${error.message}`, stderr));
    });
    child.on('close', (code) => {
      signal?.removeEventListener('abort', onAbort);
      const wallSeconds = (performance.now() - started) / 1000;
      if (signal?.aborted) return reject(new FfmpegError(`${bin} killed: timeout or cancellation`, stderr));
      if (code !== 0)
        return reject(new FfmpegError(`${bin} exited with ${code}: ${stderr.slice(-600)}`, stderr));
      resolve({ stdout, stderr, wallSeconds });
    });
  });
}

export const FFMPEG = process.env.FFMPEG_PATH ?? 'ffmpeg';
export const FFPROBE = process.env.FFPROBE_PATH ?? 'ffprobe';
/** Threads per FFmpeg process. CPU cost is estimated as wall time x threads. */
export const RENDER_THREADS = Number(process.env.RENDER_THREADS ?? 2);

export function ffmpeg(args: readonly string[], signal?: AbortSignal): Promise<ProcessResult> {
  return run(FFMPEG, ['-hide_banner', '-nostdin', '-y', '-threads', String(RENDER_THREADS), ...args], signal);
}
