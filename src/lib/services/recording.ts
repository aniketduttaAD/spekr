import { get } from 'svelte/store';
import { recordingStore } from '$lib/stores/recording';
import { AudioCaptureService, convertFloat32ToInt16 } from '$lib/services/audio';
import { transcribePcm16Audio } from '$lib/services/deepgram';
import { hasAnyApiKey } from '$lib/auth/storage';
import { copyToClipboard } from '$lib/utils/clipboard';
import { parseCommand, isCommand } from '$lib/automation/command-parser';
import { launchApp, switchToApp, closeApp } from '$lib/automation/app-launcher';
import { loadAutomationSettings } from '$lib/stores/automation';
import { goto } from '$app/navigation';

let audioService: AudioCaptureService | null = null;
let recordedChunks: Float32Array[] = [];
let isRecording = false;

export async function initializeAudioService(): Promise<void> {
  if (!audioService) {
    audioService = new AudioCaptureService();
  }
}

export async function cleanupAudioService(): Promise<void> {
  if (audioService) {
    await audioService.cleanup();
    audioService = null;
  }
}

async function startRecording(): Promise<void> {
  if (isRecording) return;
  
  const configured = await hasAnyApiKey();
  if (!configured) {
    recordingStore.setError('You need to configure an API key before using the microphone.');
    goto('/setup');
    return;
  }

  if (!audioService) {
    await initializeAudioService();
  }

  if (!audioService) {
    recordingStore.setError('Services not initialized');
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach(track => track.stop());
  } catch (err) {
    recordingStore.setError('Microphone permission required. Please allow access.');
    return;
  }

  try {
    isRecording = true;
    recordedChunks = [];
    recordingStore.startRecording();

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
    isRecording = false;
    const errorMessage = err instanceof Error ? err.message : 'Failed to start recording';
    recordingStore.setError(errorMessage);
  }
}

async function stopRecording(): Promise<void> {
  if (!isRecording) return;
  
  try {
    isRecording = false;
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
    
    const result = await transcribePcm16Audio(int16, {
      sampleRate: 16000,
      language: 'en-US',
      model: 'nova-2',
      punctuate: true
    });

    if (result && result.transcript) {
      recordingStore.addTranscript(result.transcript, result.confidence, true);

      const automationSettings = await loadAutomationSettings();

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

      if (automationSettings.autoCopyToClipboard) {
        await copyToClipboard(result.transcript);
      }
    }

    recordingStore.completeRecording();
  } catch (err) {
    isRecording = false;
    const errorMessage = err instanceof Error ? err.message : 'Failed to stop recording';
    recordingStore.setError(errorMessage);
  }
}

