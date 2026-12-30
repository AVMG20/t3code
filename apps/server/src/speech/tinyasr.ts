import type * as Koffi from "koffi";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

const file = (filename: string, size: number, sha256: string) => ({
  id: "TelegramMessenger/TinyASR",
  revision: "0b8ad96c026b90e3d47e20fa2b3d7b0c87a68239",
  filename: `models/${filename}`,
  size,
  sha256,
});

const VAD = file(
  "silero_vad.onnx.gz",
  1_936_861,
  "4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13",
);
const LANGUAGE_DETECTOR = file(
  "tinylid.bin.gz",
  3_877_996,
  "40237963d6012b31ac8a62a3efe887f0a1a1a07ed6dd99bf0b3e48b739029876",
);
// Each pack also knows neighbouring languages. Offering only these two keeps short Dutch clips from
// being detected as Afrikaans.
const PACKS = [
  {
    file: file(
      "en-ru-uk.tzf.gz",
      33_400_935,
      "5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53",
    ),
    languages: ["en"],
  },
  {
    file: file(
      "nl-sv-no-da-is-af.tzf.gz",
      38_278_216,
      "f3953e13b986071c11fc333ae6d9ca973fc0a67e9364fb5203e4ac7082e8d234",
    ),
    languages: ["nl"],
  },
];
const FILES = [...PACKS.map((pack) => pack.file), VAD, LANGUAGE_DETECTOR];

export const TINYASR_MODEL = {
  id: "TelegramMessenger/TinyASR-en-nl",
  revision: FILES[0]!.revision,
  name: "TinyASR English + Dutch",
  description: "Tiny and very fast on any CPU, and picks English or Dutch by itself",
  filename: FILES[0]!.filename,
  size: FILES.reduce((total, { size }) => total + size, 0),
  sha256: FILES[0]!.sha256,
  files: FILES,
  languages: PACKS.flatMap((pack) => pack.languages),
  // Handy's reference runs do not cover TinyASR, and its own numbers are not comparable.
  benchmark: { accuracy: {}, secondsPer30s: { cpu: null, accelerated: null } },
  recommended: false,
  supportsStreaming: true,
  supportsLanguageDetection: true,
  supportsTranslation: false,
};

export type TinyAsrConfig = {
  readonly libraryPath: string;
  readonly vad: string;
  readonly detector: string;
  readonly packs: ReadonlyArray<{ readonly path: string; readonly languages: readonly string[] }>;
};

/** The worker's view of an installed model, whose files all sit in one directory. */
export const tinyAsrConfig = (libraryPath: string, pathOf: (filename: string) => string) => ({
  libraryPath,
  vad: pathOf(VAD.filename),
  detector: pathOf(LANGUAGE_DETECTOR.filename),
  packs: PACKS.map(({ file, languages }) => ({ path: pathOf(file.filename), languages })),
});

/** The library built from `native/tinyasr`; builds without one do not offer the model. */
export const resolveTinyAsrLibrary = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const platform = yield* HostProcess.Platform;
  const name =
    platform === "win32"
      ? "t3_tinyasr.dll"
      : platform === "darwin"
        ? "libt3_tinyasr.dylib"
        : "libt3_tinyasr.so";
  for (const directory of [
    // Beside the archive that holds apps/server/dist in a packaged desktop app.
    "../../../../tinyasr",
    "../../../../native/tinyasr/target/release",
    "../../../native/tinyasr/target/release",
  ]) {
    const candidate = path.resolve(import.meta.dirname, directory, name);
    if (yield* fs.exists(candidate).pipe(Effect.orElseSucceed(() => false))) return candidate;
  }
  return undefined;
});

type Word = { readonly text: string; readonly join?: boolean };
type SessionEvent =
  | { readonly type: "commit"; readonly words: readonly Word[] }
  | { readonly type: "partial"; readonly open: readonly Word[]; readonly tail: readonly Word[] }
  | { readonly type: "eou" };
type Options = { readonly language?: string };

/**
 * TinyASR behind the part of transcribe-cpp's model API the speech worker uses. Self-contained so
 * the worker can inline it with `toString()`: reference nothing from module scope.
 */
export function loadTinyAsr(
  koffi: typeof Koffi,
  config: TinyAsrConfig,
  readModel: (path: string) => Uint8Array,
  threads: number,
) {
  const rate = 16_000;
  const lib = koffi.load(config.libraryPath);
  const native = {
    version: lib.func("tinyasr_version", "uint32_t", []),
    load: lib.func("tinyasr_load", "void *", [
      "void *",
      "size_t",
      "void *",
      "size_t",
      "void *",
      "size_t",
    ]),
    setThreads: lib.func("tinyasr_set_threads", "void", ["void *", "uint32_t"]),
    sessionNew: lib.func("tinyasr_session_new", "void *", [
      "void *",
      "const char *",
      "void *",
      "uint32_t",
      "int",
      "void *",
      "size_t",
    ]),
    sessionPush: lib.func("tinyasr_session_push", "const char *", ["void *", "float *", "size_t"]),
    sessionFinish: lib.func("tinyasr_session_finish", "const char *", ["void *"]),
    sessionFree: lib.func("tinyasr_session_free", "void", ["void *"]),
    fileNew: lib.func("tinyasr_file_new", "void *", [
      "void *",
      "const char *",
      "uint32_t",
      "void *",
      "size_t",
    ]),
    filePush: lib.func("tinyasr_file_push", "void", ["void *", "float *", "size_t"]),
    fileFinish: lib.func("tinyasr_file_finish", "void", ["void *"]),
    fileNext: lib.func("tinyasr_file_next", "const char *", ["void *"]),
    fileFree: lib.func("tinyasr_file_free", "void", ["void *"]),
    detectorLoad: lib.func("tinylid_load", "void *", ["void *", "size_t"]),
    detectorSetVad: lib.func("tinylid_set_vad", "int32_t", ["void *", "void *", "size_t"]),
    detectorSpeech: lib.func("tinylid_speech", "int64_t", [
      "void *",
      "float *",
      "size_t",
      "void *",
    ]),
    detect: lib.func("tinylid_detect", "int32_t", [
      "void *",
      "float *",
      "size_t",
      "const char *",
      "void *",
      "size_t",
      "void *",
    ]),
  };
  if (native.version() !== 10) throw new Error("Unsupported TinyASR library version.");
  const message = Buffer.alloc(512);
  const text = (buffer: Buffer) => buffer.toString("utf8", 0, buffer.indexOf(0));
  const required = (handle: unknown, operation: string) => {
    if (!handle) throw new Error(`TinyASR ${operation} failed: ${text(message)}`);
    return handle;
  };
  const vad = readModel(config.vad);
  const recognizers = new Map<string, unknown>();
  for (const pack of config.packs) {
    const data = readModel(pack.path);
    const recognizer = required(
      native.load(data, data.length, vad, vad.length, message, message.length),
      "model load",
    );
    native.setThreads(recognizer, threads);
    for (const language of pack.languages) recognizers.set(language, recognizer);
  }
  const languages = [...recognizers.keys()];
  const candidates = languages.join(",");
  const detectorData = readModel(config.detector);
  const detector = native.detectorLoad(detectorData, detectorData.length);
  if (!detector || native.detectorSetVad(detector, vad, vad.length) !== 0)
    throw new Error("TinyASR language detector load failed.");

  /** The likeliest language and how sure it is; undefined while nobody has spoken. */
  const detectLanguage = (pcm: Float32Array) => {
    const code = Buffer.alloc(32);
    const probability = new Float32Array(1);
    const found = native.detect(
      detector,
      pcm,
      pcm.length,
      candidates,
      code,
      code.length,
      probability,
    );
    return found === 1 ? { language: text(code), probability: probability[0]! } : undefined;
  };
  const append = (before: string, words: readonly Word[]) => {
    let result = before;
    for (const word of words) result += (result && !word.join ? " " : "") + word.text;
    return result;
  };
  const concat = (blocks: readonly Float32Array[]) => {
    const pcm = new Float32Array(blocks.reduce((total, block) => total + block.length, 0));
    let at = 0;
    for (const block of blocks) {
      pcm.set(block, at);
      at += block.length;
    }
    return pcm;
  };
  const recognizerFor = (language: string) =>
    required(recognizers.get(language), `lookup of language ${language}`);
  const transcribe = (pcm: Float32Array, language: string) => {
    const run = required(
      native.fileNew(recognizerFor(language), language, 0, message, message.length),
      "transcription",
    );
    try {
      native.filePush(run, pcm, pcm.length);
      native.fileFinish(run);
      let result = "";
      for (let piece = native.fileNext(run); piece; piece = native.fileNext(run))
        result = append(result, JSON.parse(piece) as Word[]);
      return result;
    } finally {
      native.fileFree(run);
    }
  };

  const openStream = (options: Options) => {
    // A session takes exactly one language, so without a hint audio waits until enough was said.
    let language = options.language;
    let certain = language !== undefined;
    let session: unknown;
    let received: Float32Array[] = [];
    let unchecked = 0;
    const heard = { full: "", committed: "", tentative: "" };
    const free = () => {
      if (session) native.sessionFree(session);
      session = undefined;
    };
    const apply = (json: string | null) => {
      let committedChanged = false;
      let tentativeChanged = false;
      for (const event of JSON.parse(json ?? "[]") as SessionEvent[]) {
        if (event.type === "commit") {
          heard.committed = append(heard.committed, event.words);
          heard.tentative = "";
          committedChanged = true;
        } else if (event.type === "partial") {
          const words = [...event.open, ...event.tail];
          // Clients show the two parts end to end.
          const gap = heard.committed && words[0] && !words[0].join ? " " : "";
          heard.tentative = gap + append("", words);
          tentativeChanged = true;
        }
      }
      heard.full = heard.committed;
      return { committedChanged, tentativeChanged };
    };
    const start = () => {
      session = required(
        native.sessionNew(recognizerFor(language!), language, null, 0, 0, message, message.length),
        "stream",
      );
    };
    const chooseLanguage = () => {
      if (unchecked < rate / 2) return;
      unchecked = 0;
      const recent = concat(received).slice(-10 * rate);
      const speech = Number(
        native.detectorSpeech(detector, recent, recent.length, new Float32Array(recent.length)),
      );
      if (speech < 1.5 * rate) return;
      const detected = detectLanguage(recent);
      if (!detected || (detected.probability < 0.7 && speech < 4 * rate)) return;
      language = detected.language;
      certain = detected.probability >= 0.9;
    };
    return {
      text: heard,
      feed: async (pcm: Float32Array) => {
        // The end of the recording checks an uncertain guess against everything that was said.
        if (!certain) received.push(pcm);
        if (!session) {
          unchecked += pcm.length;
          if (language === undefined) chooseLanguage();
          if (language === undefined) return { committedChanged: false, tentativeChanged: false };
          start();
          const pending = received.length ? concat(received) : pcm;
          if (certain) received = [];
          return apply(native.sessionPush(session, pending, pending.length));
        }
        return apply(native.sessionPush(session, pcm, pcm.length));
      },
      finalize: async () => {
        if (!certain) {
          const pcm = concat(received);
          const detected = detectLanguage(pcm.subarray(0, 60 * rate))?.language ?? language;
          if (detected !== language || !session) {
            free();
            heard.full = detected ? transcribe(pcm, detected) : "";
            return;
          }
        }
        if (session) apply(native.sessionFinish(session));
      },
      reset: free,
    };
  };

  return {
    backend: "cpu",
    capabilities: {
      languages,
      supportsStreaming: true,
      supportsTranslate: false,
      maxAudioMs: 0,
    },
    supports: (feature: string) => feature === "long_form",
    createSession: () => ({
      stream: async (options: Options) => openStream(options),
      run: async (pcm: Float32Array, options: Options) => {
        const language = options.language ?? detectLanguage(pcm.subarray(0, 60 * rate))?.language;
        return { text: language ? transcribe(pcm, language) : "" };
      },
      dispose() {},
    }),
  };
}
