<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { goto } from '$app/navigation';
  import { setupStore } from '$lib/stores/setup';
  import { hasAnyApiKey } from '$lib/auth/storage';
  import { recordingStore } from '$lib/stores/recording';
  import { AudioCaptureService, convertFloat32ToInt16 } from '$lib/services/audio';
  import { transcribePcm16Audio } from '$lib/services/deepgram';
  import { copyToClipboard } from '$lib/utils/clipboard';
  import { pasteToActiveWindow } from '$lib/automation/clipboard';
  import { parseCommand, isCommand, isQuestion, extractQuestion } from '$lib/automation/command-parser';
  import { launchApp, switchToApp, closeApp, openBrowserWithSearch } from '$lib/automation/app-launcher';
  import { detectActiveTextInput } from '$lib/automation/text-detection';
  import { loadAutomationSettings } from '$lib/stores/automation';
  import { initializeAudioService, cleanupAudioService } from '$lib/services/recording';
  import PushToTalkButton from '$lib/components/PushToTalkButton.svelte';
  import TranscriptionDisplay from '$lib/components/TranscriptionDisplay.svelte';

  let isLoading = $state(true);
  let isConfigured = $state(false);
  let hasAudioPermission = $state(false);
  let isCheckingPermission = $state(false);
  let recordingError = $state<string | null>(null);

  let recordingState = $state($recordingStore.state);
  let audioLevel = $state($recordingStore.audioLevel);
  let recordingProvider = $state<'deepgram' | 'openai'>('deepgram');

  let audioService: AudioCaptureService | null = null;
  let recordedChunks: Float32Array[] = [];
  let automationSettings = $state({
    autoCopyToClipboard: true,
    autoPaste: false,
    smartTextDetection: false,
    appLauncher: true
  });

  $effect(() => {
    recordingState = $recordingStore.state;
    audioLevel = $recordingStore.audioLevel;
  });

  onMount(async () => {
    const configured = await setupStore.checkConfiguration();
    isConfigured = configured;
    isLoading = false;

    if (!configured) {
      goto('/setup');
      return;
    }

    try {
      audioService = new AudioCaptureService();
      await checkAudioPermission();
      automationSettings = await loadAutomationSettings();
      await initializeAudioService();
    } catch (err) {
      recordingError = err instanceof Error ? err.message : 'Failed to initialize services';
    }
  });

  onDestroy(async () => {
    if (audioService) {
      await audioService.cleanup();
    }
    await cleanupAudioService();
  });

  async function checkAudioPermission() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      recordingError = 'Your browser does not support audio recording. Please use a modern browser like Chrome, Firefox, or Edge.';
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => track.stop());
      hasAudioPermission = true;
      recordingError = null;
    } catch (err) {
      hasAudioPermission = false;
      if (err instanceof Error) {
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          recordingError = 'Microphone permission denied. Please allow microphone access in your browser settings.';
        } else if (err.name === 'NotFoundError') {
          recordingError = 'No microphone found. Please connect a microphone and refresh the page.';
        } else {
          recordingError = `Microphone access error: ${err.message}`;
        }
      }
    }
  }

  async function requestPermission() {
    isCheckingPermission = true;
    await checkAudioPermission();
    isCheckingPermission = false;
  }

  async function handleStartRecording() {
    const configured = await hasAnyApiKey();
    if (!configured) {
      recordingError = 'You need to configure an API key before using the microphone.';
      goto('/setup');
      return;
    }

    if (!audioService) {
      recordingStore.setError('Services not initialized');
      return;
    }

    if (!hasAudioPermission) {
      recordingStore.setError('Microphone permission required. Please allow access.');
      return;
    }

    try {
      recordedChunks = [];

      recordingStore.startRecording();
      recordingError = null;

      await audioService.initialize({
        sampleRate: 16000,
        channels: 1,
        bufferSize: 4096
      });

      audioService.onData((audioData) => {
        recordedChunks.push(new Float32Array(audioData));

        const sum = audioData.reduce((acc, val) => acc + Math.abs(val), 0);
        const average = sum / audioData.length;
        const normalized = Math.max(0, average - 0.005);
        const level = Math.min(100, normalized * 1500);
        recordingStore.setAudioLevel(level);
      });

      await audioService.start();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to start recording';
      recordingStore.setError(errorMessage);
      recordingError = errorMessage;
    }
  }

  async function handleStopRecording() {
    try {
      recordingStore.stopRecording();

      if (audioService) {
        await audioService.stop();
      }

      const totalLength = recordedChunks.reduce((sum, chunk) => sum + chunk.length, 0);
      const combined = new Float32Array(totalLength);
      let offset = 0;
      for (const chunk of recordedChunks) {
        combined.set(chunk, offset);
        offset += chunk.length;
      }

      const int16 = convertFloat32ToInt16(combined);
      let result = null;

      if (recordingProvider === 'deepgram') {
        result = await transcribePcm16Audio(int16, {
          sampleRate: 16000,
          language: 'en-US',
          model: 'nova-2',
          punctuate: true
        });
      } else {
        const { transcribeWithOpenAI } = await import('$lib/services/openai');
        result = await transcribeWithOpenAI(int16, {
          sampleRate: 16000,
          language: 'en',
          model: 'gpt-4o-mini-transcribe'
        });
      }

      if (result && result.transcript) {
        recordingStore.addTranscript(result.transcript, result.confidence, true);

        if (automationSettings.appLauncher && isCommand(result.transcript)) {
          const command = parseCommand(result.transcript);
          if (command) {
            let success = false;
            switch (command.type) {
              case 'open':
                success = await launchApp(command.appName);
                if (success) {
                  recordingStore.addTranscript(`✓ Opened ${command.appName}`, 1.0, true);
                } else {
                  recordingStore.addTranscript(`✗ Could not open ${command.appName}`, 1.0, true);
                }
                break;
              case 'switch':
                success = await switchToApp(command.appName);
                if (success) {
                  recordingStore.addTranscript(`✓ Switched to ${command.appName}`, 1.0, true);
                } else {
                  recordingStore.addTranscript(`✗ Could not switch to ${command.appName}`, 1.0, true);
                }
                break;
              case 'close':
                success = await closeApp(command.appName);
                if (success) {
                  recordingStore.addTranscript(`✓ Closed ${command.appName}`, 1.0, true);
                } else {
                  recordingStore.addTranscript(`✗ Could not close ${command.appName}`, 1.0, true);
                }
                break;
            }
            recordingStore.completeRecording();
            return;
          }
        }

        if (isQuestion(result.transcript) && !isCommand(result.transcript)) {
          const question = extractQuestion(result.transcript);
          if (question) {
            const chromeLaunched = await launchApp('chrome');
            if (chromeLaunched) {
              await new Promise(resolve => setTimeout(resolve, 1000));
            }
            const searchSuccess = await openBrowserWithSearch(question);
            if (searchSuccess) {
              recordingStore.addTranscript(`✓ Searching for: ${question}`, 1.0, true);
            } else {
              recordingStore.addTranscript(`✗ Could not open search`, 1.0, true);
            }
            recordingStore.completeRecording();
            return;
          }
        }

        if (automationSettings.autoCopyToClipboard) {
          await copyToClipboard(result.transcript);
        }

        if (automationSettings.autoPaste || automationSettings.smartTextDetection) {
          let shouldPaste = false;
          
          if (automationSettings.smartTextDetection) {
            const textInputInfo = await detectActiveTextInput();
            shouldPaste = textInputInfo.canType && textInputInfo.hasInput && textInputInfo.isFocused;
            
            if (shouldPaste && textInputInfo.appName) {
            }
          } else if (automationSettings.autoPaste) {
            shouldPaste = true;
          }
          
          if (shouldPaste) {
            await pasteToActiveWindow(result.transcript);
          }
        }
      }

      recordingStore.completeRecording();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to stop recording';
      recordingStore.setError(errorMessage);
    }
  }
</script>

<main class="container">
  {#if isLoading}
    <div class="loading">
      <div class="spinner"></div>
      <p>Loading...</p>
    </div>
  {:else if isConfigured}
    <div class="main-interface">
      <div class="header">
        <div class="title-group">
          <h1>Spekr</h1>
          <p class="subtitle">Voice-to-Text</p>
        </div>
        <div class="header-actions">
          <button class="settings-button" onclick={() => goto('/setup')} title="Settings">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" stroke-width="2"/>
              <circle cx="12" cy="12" r="3" stroke-width="2"/>
            </svg>
          </button>
        </div>
      </div>

      <div class="content-area">
        {#if recordingError}
          <div class="error-banner">
            <svg class="error-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <circle cx="12" cy="12" r="10" stroke-width="2"/>
              <path d="M12 8v4" stroke-width="2" stroke-linecap="round"/>
              <path d="M12 16h.01" stroke-width="2" stroke-linecap="round"/>
            </svg>
            <span>{recordingError}</span>
          </div>
        {/if}

        {#if !hasAudioPermission}
          <div class="permission-request">
            <svg class="mic-large-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M12 19v4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M8 23h8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <h2>Microphone Access Required</h2>
            <p>Spekr needs access to your microphone to transcribe your voice.</p>
            <button
              class="permission-button"
              onclick={requestPermission}
              disabled={isCheckingPermission}
            >
              {#if isCheckingPermission}
                <div class="small-spinner"></div>
                Checking...
              {:else}
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                Allow Microphone Access
              {/if}
            </button>
          </div>
        {:else}
          <div class="recording-section">
            <div class="provider-selector">
              <span class="provider-label-text">Transcription Provider:</span>
              <div class="provider-tabs">
                <button
                  type="button"
                  class:active={recordingProvider === 'deepgram'}
                  onclick={() => { recordingProvider = 'deepgram'; }}
                >
                  Deepgram
                </button>
                <button
                  type="button"
                  class:active={recordingProvider === 'openai'}
                  onclick={() => { recordingProvider = 'openai'; }}
                >
                  OpenAI
                </button>
              </div>
            </div>

            <PushToTalkButton
              onStart={handleStartRecording}
              onStop={handleStopRecording}
              disabled={false}
            />
            <p class="instruction-text">
              Hold the button and speak to start transcription
            </p>
            {#if recordingState === 'recording'}
              <p class="recording-status">
                Listening…
                <span
                  class="level-indicator"
                  style={`transform: scale(${0.8 + audioLevel / 200}); opacity: ${0.4 + audioLevel / 200};`}
                ></span>
                <span class="level-value">{Math.round(audioLevel)}%</span>
              </p>
            {:else if recordingState === 'processing'}
              <p class="recording-status">Processing transcription…</p>
            {:else if recordingState === 'complete'}
              <p class="recording-status">Recording complete.</p>
            {/if}
          </div>

          <div class="transcription-section">
            <TranscriptionDisplay />
          </div>
        {/if}
      </div>
    </div>
  {/if}
</main>

<style>
  :global(body) {
    margin: 0;
    padding: 0;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
    background: var(--color-bg-primary, #f0f7ff);
    min-height: 100vh;
    overflow-x: hidden;
  }

  .container {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    box-sizing: border-box;
  }

  .loading {
    text-align: center;
    color: var(--color-text-primary, #1e293b);
  }

  .spinner {
    width: 40px;
    height: 40px;
    border: 3px solid var(--color-border, #cbd5e1);
    border-top-color: var(--color-accent, #3b82f6);
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
    margin: 0 auto 16px;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  .loading p {
    font-size: 16px;
    margin: 0;
    color: var(--color-text-secondary, #475569);
  }

  .main-interface {
    background: var(--color-bg-secondary, #ffffff);
    border: 1px solid var(--color-border, #e5e7eb);
    border-radius: 16px;
    box-shadow: var(--shadow-lg, 0 10px 15px -3px rgba(0, 0, 0, 0.1));
    max-width: 900px;
    width: 100%;
    max-height: 90vh;
    overflow-y: auto;
    overflow-x: hidden;
    box-sizing: border-box;
  }

  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 24px 32px;
    background: var(--color-bg-tertiary, #e6f2ff);
    border-bottom: 1px solid var(--color-border-light, #e2e8f0);
    border-radius: 16px 16px 0 0;
  }

  .title-group h1 {
    margin: 0;
    font-size: 24px;
    font-weight: 600;
    color: var(--color-text-primary, #1e293b);
  }

  .title-group .subtitle {
    margin: 0;
    font-size: 14px;
    color: var(--color-text-secondary, #475569);
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .settings-button {
    background: var(--color-bg-secondary, #ffffff);
    border: 1px solid var(--color-border, #cbd5e1);
    border-radius: 8px;
    padding: 8px;
    cursor: pointer;
    transition: all 0.2s;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .settings-button:hover {
    background: var(--color-accent-light, #dbeafe);
    border-color: var(--color-accent, #3b82f6);
  }

  .settings-button .icon {
    width: 20px;
    height: 20px;
    color: var(--color-text-secondary, #475569);
  }

  .settings-button:hover .icon {
    color: var(--color-accent, #3b82f6);
  }

  .content-area {
    padding: 32px;
    display: flex;
    flex-direction: column;
    gap: 32px;
  }

  .error-banner {
    margin: 0 0 20px;
    padding: 16px;
    background: var(--color-error-bg, #fee2e2);
    border: 1px solid var(--color-error, #ef4444);
    border-radius: 8px;
    display: flex;
    align-items: center;
    gap: 12px;
    color: var(--color-error, #ef4444);
  }

  .error-icon {
    width: 24px;
    height: 24px;
    flex-shrink: 0;
  }

  .permission-request {
    padding: 48px 32px;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 24px;
  }

  .mic-large-icon {
    width: 80px;
    height: 80px;
    color: var(--color-accent, #3b82f6);
  }

  .permission-request h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    color: var(--color-text-primary, #1e293b);
  }

  .permission-request p {
    margin: 0;
    font-size: 15px;
    color: var(--color-text-secondary, #475569);
    max-width: 400px;
  }

  .permission-button {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 28px;
    background: var(--color-accent, #3b82f6);
    color: white;
    border: none;
    border-radius: 8px;
    font-size: 15px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s;
  }

  .permission-button:hover:not(:disabled) {
    background: var(--color-accent-hover, #2563eb);
    transform: translateY(-1px);
    box-shadow: var(--shadow-md, 0 4px 6px -1px rgba(0, 0, 0, 0.1));
  }

  .permission-button:active:not(:disabled) {
    transform: translateY(0);
  }

  .permission-button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .permission-button .icon {
    width: 20px;
    height: 20px;
  }

  .small-spinner {
    width: 16px;
    height: 16px;
    border: 2px solid rgba(255, 255, 255, 0.3);
    border-top-color: white;
    border-radius: 50%;
    animation: spin 0.6s linear infinite;
  }

  .recording-section {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    padding: 24px;
    background: var(--color-bg-tertiary, #e6f2ff);
    border-radius: 12px;
    border: 1px solid var(--color-border-light, #e2e8f0);
  }

  .provider-selector {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 8px;
  }

  .provider-label-text {
    font-size: 14px;
    font-weight: 500;
    color: var(--color-text-primary, #1e293b);
  }

  .provider-tabs {
    display: inline-flex;
    border-radius: 999px;
    border: 1px solid var(--color-border, #e5e7eb);
    overflow: hidden;
    background: var(--color-bg-secondary, #ffffff);
  }

  .provider-tabs button {
    border: none;
    background: transparent;
    padding: 6px 14px;
    font-size: 13px;
    font-weight: 500;
    color: var(--color-text-secondary, #475569);
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease;
  }

  .provider-tabs button.active {
    background: var(--color-accent, #3b82f6);
    color: #ffffff;
  }

  .instruction-text {
    margin: 0;
    font-size: 14px;
    color: var(--color-text-secondary, #475569);
    text-align: center;
  }

  .recording-status {
    margin: 0;
    margin-top: 4px;
    font-size: 13px;
    color: var(--color-text-tertiary, #64748b);
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .level-indicator {
    width: 10px;
    height: 10px;
    border-radius: 999px;
    background: radial-gradient(circle, var(--color-accent, #3b82f6), transparent);
    transition: transform 0.1s ease-out, opacity 0.1s ease-out;
  }

  .level-value {
    font-variant-numeric: tabular-nums;
    font-size: 12px;
    color: var(--color-text-secondary, #475569);
  }

  .transcription-section {
    width: 100%;
  }

  .main-interface::-webkit-scrollbar {
    width: 8px;
  }

  .main-interface::-webkit-scrollbar-track {
    background: var(--color-bg-tertiary, #e6f2ff);
    border-radius: 0 16px 16px 0;
  }

  .main-interface::-webkit-scrollbar-thumb {
    background: var(--color-border, #cbd5e1);
    border-radius: 4px;
  }

  .main-interface::-webkit-scrollbar-thumb:hover {
    background: var(--color-accent, #3b82f6);
  }

  * {
    box-sizing: border-box;
  }
</style>
