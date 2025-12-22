# Spekr

A cross-platform desktop voice-to-text application built with Tauri, Svelte, and Deepgram. Convert your voice to text in real-time with push-to-talk functionality.

## Overview

Spekr is a lightweight desktop app that provides real-time speech-to-text transcription. It runs natively on macOS, Windows, and Linux, using Deepgram's API for accurate transcriptions.

**Key Capabilities:**
- Real-time voice transcription with push-to-talk
- Cross-platform support (macOS, Windows, Linux)
- Voice-controlled app automation
- Automatic clipboard integration
- High accuracy with Deepgram's Nova-2 model

## Features

- **Push-to-Talk Recording** - Hold button to record, release to transcribe
- **Real-time Transcription** - Instant speech-to-text conversion
- **Voice Commands** - Control apps with commands like "Open Chrome", "Switch to Code", "Close Spotify"
- **Clipboard Integration** - Auto-copy transcriptions
- **Audio Visualization** - Visual feedback for microphone input
- **API Key Management** - Secure storage for Deepgram/OpenAI keys

## Tech Stack

- **Frontend**: Svelte 5, SvelteKit, TypeScript, Vite
- **Backend**: Tauri 2, Rust
- **APIs**: Deepgram (speech-to-text), OpenAI (optional)

## Prerequisites

**All Platforms:**
- **Node.js** (v18+) - [Download](https://nodejs.org/)
- **pnpm** (v8+) - Install with `npm install -g pnpm`
- **Rust** (latest stable) - [Install Rust](https://www.rust-lang.org/tools/install)
- **Deepgram API key** - Get one at [Deepgram](https://www.deepgram.com/)
- **OpenAI API key** (optional) - Get one at [OpenAI Platform](https://platform.openai.com/api-keys)

**Platform-Specific:**

**macOS:**
```bash
xcode-select --install
```

**Windows:**
- **Visual Studio C++ Build Tools** - [Download](https://visualstudio.microsoft.com/visual-cpp-build-tools/)
- **WebView2** (pre-installed on Windows 10/11)

**Linux (Debian/Ubuntu):**
```bash
sudo apt update
sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
```

## Quick Start

1. **Clone and install:**
   ```bash
   git clone https://github.com/aniketduttaAD/spekr
   cd spekr
   pnpm install
   ```

2. **Get Deepgram API key:**
   - Sign up at [Deepgram](https://www.deepgram.com/)
   - Create an API key

3. **Run development server:**
   ```bash
   pnpm dev
   ```

4. **Configure API key:**
   - Enter your Deepgram API key when prompted
   - Grant microphone permissions
   - Start using the app

## Building

**Development:**
```bash
pnpm dev
```

**Production Build:**

**macOS:**
```bash
pnpm build:macos              
pnpm build:macos:arm64        
pnpm build:macos:x64         
```

**Windows:**
```bash
pnpm build:windows
pnpm build:windows:x64
```

**Linux:**
```bash
pnpm build:linux
pnpm build:linux:x64
```

**Current Platform:**
```bash
pnpm build:tauri
```

**Build Outputs:**
- macOS: `src-tauri/target/release/bundle/macos/` (.dmg, .app)
- Windows: `src-tauri/target/release/bundle/msi/` or `nsis/` (.msi, .exe)
- Linux: `src-tauri/target/release/bundle/deb/` or `appimage/` (.deb, .AppImage, .rpm)

## Usage

1. Launch the app (`pnpm dev` or built executable)
2. Enter your Deepgram API key (first time only)
3. Allow microphone access when prompted
4. Hold push-to-talk button and speak
5. Release button to transcribe
6. Copy text or enable auto-copy in settings

**Voice Commands** (enable in settings):
- "Open Chrome" - Launches apps
- "Switch to Code" - Switches between apps
- "Close Spotify" - Closes apps

## Testing

Run `pnpm dev` and test:
- Voice recording and transcription
- API key validation
- App automation commands
- Clipboard integration

## Troubleshooting

**Microphone Permission:**
- macOS: System Preferences → Security & Privacy → Microphone
- Windows: Settings → Privacy → Microphone
- Linux: Check PulseAudio/ALSA permissions

**Platform-Specific:**
- macOS: Install Xcode Command Line Tools (`xcode-select --install`)
- Windows: Install Visual Studio C++ Build Tools
- Linux: Install required system dependencies (see Prerequisites)

**API Key Issues:**
- Verify internet connection
- Check API key format (no spaces)
- Ensure Deepgram account is active

**App Automation:**
- macOS: Grant accessibility permissions
- Windows: Run as administrator if needed
- Linux: Install required system libraries

**Note:** Cross-compilation can be complex. Building Windows apps from macOS requires additional setup and may not work reliably. It's recommended to build on the target platform when possible.
---