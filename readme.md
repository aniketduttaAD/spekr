# Spekr — Cross‑Platform Voice‑to‑Text Desktop App

Spekr is a lightweight, cross‑platform desktop voice‑to‑text application built with **Tauri**, **SvelteKit**, and **Deepgram / OpenAI**. It is designed around a simple and reliable **push‑to‑talk** workflow, accurate speech transcription, and a small set of practical voice automations.

Spekr runs on **macOS, Linux, and Windows**, with a minimal native footprint and no background recording.

---

## Features

* Hold‑to‑speak push‑to‑talk recording
* Release‑to‑transcribe workflow
* Switchable transcription providers:

  * Deepgram (Nova‑2)
  * OpenAI (`gpt‑4o‑mini‑transcribe`, optional)
* Fast, accurate speech‑to‑text
* Automatic copy‑to‑clipboard (optional)
* Simple voice commands:

  * "open <app>" (launches an application or falls back to browser search)
  * Spoken questions open a browser search
* Cross‑platform desktop support via Tauri
* Local storage of API keys using Tauri plugin‑store

---

## Prerequisites

### All Platforms

* **Node.js** v18 or later
* **pnpm** v8 or later
* **Rust (stable)**
* **Tauri CLI** (`cargo install tauri-cli`)
* **Deepgram API key** (required)
* **OpenAI API key** (optional, if using OpenAI transcription)

### macOS

* macOS 12+
* Xcode Command Line Tools (`xcode-select --install`)

### Linux

* GTK and WebKit dependencies (per Tauri docs)
* `build-essential` / `gcc` / `pkg-config`

### Windows

* Windows 10 or later
* Microsoft C++ Build Tools
* WebView2 Runtime

---

## Build & Run

### Development

```bash
git clone https://github.com/aniketduttaAD/spekr
cd spekr
pnpm install
pnpm dev
```

### Production Build

```bash
pnpm build:tauri
```

**Build output directory:**

```
src-tauri/target/release/bundle/
```

---

## Using the App

1. Launch the app (development or production build).
2. Open **Settings → Deepgram Config**.
3. Paste your **Deepgram API key** and save.

   * (Optional) Add your **OpenAI API key** to enable OpenAI transcription.
4. Grant **microphone permission** when prompted.
5. Hold the central **push‑to‑talk** button and speak.
6. Release the button to trigger transcription.
7. The transcript appears in the UI and is copied to the clipboard if auto‑copy is enabled.

### Supported Voice Commands

* **"open <app>"** — attempts to launch the requested application; if not found, opens a browser search
* **Spoken questions** — opens a browser search for the query

---

## Permissions Required

* **Microphone access only**

No background recording, screen access, or system‑level permissions are used.

---

## Architecture & Implementation

This section explains how Spekr works end-to-end, focusing on the data flow, responsibilities of each layer, and where to make changes when extending the app.

The application is structured so that **UI**, **audio capture**, **transcription**, and **automation** are clearly separated. This keeps the system easy to reason about and reduces coupling between features.

### Audio Capture

Audio capture is triggered directly by the UI and lives entirely on the client side.

* The push-to-talk interaction starts and stops recording via logic in `src/lib/services/recording.ts`.
* Low-level microphone access is implemented in `src/lib/services/audio.ts` using the Web Audio API.
* An `AudioContext` and `MediaStream` are created only while recording is active.
* Audio frames are received as `Float32` buffers through a `ScriptProcessorNode` and passed back to the recorder via callbacks.

Recording only occurs while the user actively holds the button; no background audio capture exists.

### Recording Lifecycle

The recording lifecycle is managed in `src/lib/services/recording.ts`:

* On **start**, the recorder initializes audio capture and begins buffering audio frames.
* During recording, incoming `Float32` frames are appended to an in-memory buffer.
* On **stop**, all buffered frames are concatenated into a single `Float32Array`.

This approach keeps audio handling predictable and avoids partial or corrupted recordings.

### Audio Level / Speech Strength

While recording, the app computes a simple real-time audio level:

* Each audio frame’s average absolute amplitude is calculated and lightly normalized.
* The computed level is sent to the `recording` Svelte store.
* UI components such as `PushToTalkButton.svelte` use this value to drive visual feedback (pulse and level bar).

This is purely visual feedback and does not affect transcription quality.

### Audio Format Conversion

Before sending audio to transcription providers, the recorded audio is converted:

* Captured `Float32` audio is converted to **PCM16 / linear16** using `convertFloat32ToInt16` in `src/lib/services/audio.ts`.
* The resulting `Int16Array` represents 16‑bit mono audio suitable for speech-to-text APIs.

### Transcription Flow

After recording ends, transcription is triggered synchronously.

#### Deepgram

* The recorder calls `transcribePcm16Audio` in `src/lib/services/deepgram.ts`.
* Raw PCM16 bytes are POSTed to `https://api.deepgram.com/v1/listen`.
* Request parameters include model (`nova-2` by default), encoding (`linear16`), sample rate, channels, and punctuation.
* Headers include `Content-Type: audio/l16` and `Authorization: Token <DEEPGRAM_API_KEY>`.

#### OpenAI (Optional)

* PCM16 audio is first wrapped into a WAV `Blob` using `pcm16ToWavBlob`.
* The WAV file is sent as multipart `FormData` to `https://api.openai.com/v1/audio/transcriptions`.
* The default model used is `gpt-4o-mini-transcribe`.

### Response Handling

* Deepgram responses are parsed for final transcript text from channel alternatives.
* OpenAI responses are parsed from the returned JSON `text` field.
* The final transcript is written to the `recording` Svelte store.
* UI components such as `TranscriptionDisplay.svelte` reactively update when the store changes.

### Clipboard and Voice Automation

Once a transcript is finalized:

* Automation settings are loaded from local storage.
* If enabled, the transcript is copied to the clipboard using helpers in `src/lib/utils/clipboard.ts`.
* The transcript is matched against simple command patterns (for example `open <app>`).
* Command parsing is handled in `src/lib/automation/command-parser.ts`.
* Application launching logic lives in `src/lib/automation/app-launcher.ts`.

If an app cannot be launched, the command gracefully falls back to a browser search.

### API Key Storage

* API keys are stored locally using the Tauri plugin-store.
* Storage and retrieval logic lives in `src/lib/auth/storage.ts`.
* Basic key validation is performed before making transcription requests.

Keys never leave the local machine except when used directly in API calls.

### Permissions Handling

* Microphone permission checks and requests are handled in `src/lib/services/audio.ts`.
* Permission is requested only when recording starts.
* If permission is denied or API keys are missing, the app redirects the user to setup.

### UI and State Management

* UI components live under `src/lib/components`.
* Recording and transcription state is managed using Svelte stores under `src/lib/stores`.
* The UI layer does not directly call transcription APIs; it communicates only through services and stores.

This separation keeps UI logic simple and prevents tight coupling with external services.

---

## Limitations & Assumptions

* Transcription occurs **after recording ends** (no real‑time streaming)
* Deepgram Realtime WebSocket is not implemented in this version
* Voice automation is intentionally minimal for cross‑platform reliability
* No automated tests are included in this prototype
* Requires an active internet connection for transcription

---
