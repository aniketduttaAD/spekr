export interface AudioConfig {
  sampleRate: number;
  channels: number;
  bufferSize: number;
}

export class AudioCaptureService {
  private mediaStream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private onDataCallback: ((audioData: Float32Array) => void) | null = null;

  async initialize(config: AudioConfig = {
    sampleRate: 16000,
    channels: 1,
    bufferSize: 4096
  }): Promise<void> {
    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: config.channels,
          sampleRate: config.sampleRate,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      this.audioContext = new AudioContext({
        sampleRate: config.sampleRate
      });

      this.source = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.processor = this.audioContext.createScriptProcessor(
        config.bufferSize,
        config.channels,
        config.channels
      );

      this.processor.onaudioprocess = (event) => {
        if (this.onDataCallback) {
          const audioData = event.inputBuffer.getChannelData(0);
          this.onDataCallback(audioData);
        }
      };

      this.source.connect(this.processor);
      this.processor.connect(this.audioContext.destination);
    } catch (error) {
      throw new Error(
        `Failed to initialize audio capture: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  onData(callback: (audioData: Float32Array) => void): void {
    this.onDataCallback = callback;
  }

  async start(): Promise<void> {
    if (!this.audioContext) {
      throw new Error('Audio context not initialized. Call initialize() first.');
    }

    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }
  }

  async stop(): Promise<void> {
    if (this.audioContext && this.audioContext.state !== 'closed') {
      await this.audioContext.suspend();
    }
  }

  async cleanup(): Promise<void> {
    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }

    if (this.source) {
      this.source.disconnect();
      this.source = null;
    }

    if (this.audioContext) {
      await this.audioContext.close();
      this.audioContext = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }

    this.onDataCallback = null;
  }

  isInitialized(): boolean {
    return this.audioContext !== null && this.mediaStream !== null;
  }

  getAudioContext(): AudioContext | null {
    return this.audioContext;
  }
}

export function convertFloat32ToInt16(float32Array: Float32Array): Int16Array {
  const int16Array = new Int16Array(float32Array.length);
  for (let i = 0; i < float32Array.length; i++) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    int16Array[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return int16Array;
}

export function getAudioPermissionStatus(): Promise<PermissionStatus | null> {
  if (!navigator.permissions) {
    return Promise.resolve(null);
  }

  return navigator.permissions.query({ name: 'microphone' as PermissionName })
    .catch(() => null);
}

export async function requestAudioPermission(): Promise<boolean> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach(track => track.stop());
    return true;
  } catch {
    return false;
  }
}
