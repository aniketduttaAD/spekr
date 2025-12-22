import { get } from 'svelte/store';
import { recordingStore } from '$lib/stores/recording';
import { AudioCaptureService, convertFloat32ToInt16 } from '$lib/services/audio';
import { transcribePcm16Audio } from '$lib/services/deepgram';
import { hasAnyApiKey } from '$lib/auth/storage';
import { copyToClipboard } from '$lib/utils/clipboard';
import { parseCommand, isCommand } from '$lib/automation/command-parser';
import { launchApp } from '$lib/automation/app-launcher';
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
