import { createClient, LiveTranscriptionEvents } from '@deepgram/sdk';
import { getApiKey } from '$lib/auth/storage';

export interface TranscriptionResult {
  transcript: string;
  confidence: number;
  isFinal: boolean;
  words?: Array<{
    word: string;
    start: number;
    end: number;
    confidence: number;
  }>;
}

export interface DeepgramError {
  message: string;
  code?: string;
}

export interface StreamingConfig {
  model?: string;
  language?: string;
  punctuate?: boolean;
  interimResults?: boolean;
  encoding?: string;
  sampleRate?: number;
  channels?: number;
}

export class DeepgramStreamingService {
  private connection: any = null;
  private isConnected = false;
  private onTranscriptCallback: ((result: TranscriptionResult) => void) | null = null;
  private onErrorCallback: ((error: DeepgramError) => void) | null = null;
  private onCloseCallback: (() => void) | null = null;
  private onOpenCallback: (() => void) | null = null;

  async connect(config: StreamingConfig = {}): Promise<void> {
    const apiKey = await getApiKey();

    if (!apiKey) {
      throw new Error('No API key configured');
    }

    const client = createClient(apiKey);

    const defaultConfig = {
      model: 'nova-2',
      language: 'en-US',
      punctuate: true,
      interimResults: true,
      encoding: 'linear16',
      sampleRate: 16000,
      channels: 1,
      ...config
    };

    try {
      this.connection = client.listen.live(defaultConfig);

      this.connection.on(LiveTranscriptionEvents.Open, () => {
        this.isConnected = true;
        if (this.onOpenCallback) {
          this.onOpenCallback();
        }
      });

      this.connection.on(LiveTranscriptionEvents.Transcript, (data: any) => {
        if (this.onTranscriptCallback && data.channel) {
          const alternative = data.channel.alternatives[0];

          if (alternative && alternative.transcript) {
            this.onTranscriptCallback({
              transcript: alternative.transcript,
              confidence: alternative.confidence || 0,
              isFinal: data.is_final || false,
              words: alternative.words || []
            });
          }
        }
      });

      this.connection.on(LiveTranscriptionEvents.Error, (error: any) => {
        if (this.onErrorCallback) {
          this.onErrorCallback({
            message: error.message || 'Unknown error',
            code: error.code
          });
        }
      });

      this.connection.on(LiveTranscriptionEvents.Close, () => {
        this.isConnected = false;
        if (this.onCloseCallback) {
          this.onCloseCallback();
        }
      });

    } catch (error) {
      throw new Error(
        `Failed to connect to Deepgram: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  send(audioData: ArrayBuffer): void {
    if (!this.connection || !this.isConnected) {
      return;
    }

    try {
      this.connection.send(audioData);
    } catch {
    }
  }

  onTranscript(callback: (result: TranscriptionResult) => void): void {
    this.onTranscriptCallback = callback;
  }

  onError(callback: (error: DeepgramError) => void): void {
    this.onErrorCallback = callback;
  }

  onOpen(callback: () => void): void {
    this.onOpenCallback = callback;
  }

  onClose(callback: () => void): void {
    this.onCloseCallback = callback;
  }

  async disconnect(): Promise<void> {
    if (this.connection) {
      this.connection.finish();
      this.connection = null;
      this.isConnected = false;
    }
  }

  getConnectionStatus(): boolean {
    return this.isConnected;
  }
}

export async function validateApiKey(apiKey: string): Promise<{
  isValid: boolean;
  error?: string;
}> {
  if (!apiKey || apiKey.trim().length === 0) {
    return {
      isValid: false,
      error: 'API key cannot be empty',
    };
  }

  const trimmedKey = apiKey.trim();

  if (trimmedKey.length < 20) {
    return {
      isValid: false,
      error: 'API key appears to be too short. Please check your key.',
    };
  }

  if (trimmedKey.includes(' ')) {
    return {
      isValid: false,
      error: 'API key should not contain spaces',
    };
  }

  const validFormat = /^[a-zA-Z0-9_-]+$/.test(trimmedKey);

  if (!validFormat) {
    return {
      isValid: false,
      error: 'API key contains invalid characters. Only letters, numbers, hyphens, and underscores are allowed.',
    };
  }

  return {
    isValid: true,
  };
}

export async function getDeepgramClient() {
  const apiKey = await getApiKey();

  if (!apiKey) {
    throw new Error('No API key configured. Please set up your Deepgram API key first.');
  }

  return createClient(apiKey);
}


export async function transcribePcm16Audio(
  audio: Int16Array,
  {
    sampleRate = 16000,
    language = 'en-US',
    model = 'nova-2',
    punctuate = true,
  }: {
    sampleRate?: number;
    language?: string;
    model?: string;
    punctuate?: boolean;
  } = {}
): Promise<TranscriptionResult | null> {
  const apiKey = await getApiKey();

  if (!apiKey) {
    throw new Error('No API key configured');
  }

  const params = new URLSearchParams({
    model,
    language,
    punctuate: String(punctuate),
    encoding: 'linear16',
    sample_rate: String(sampleRate),
    channels: '1',
  });

  const response = await fetch(`https:
    method: 'POST',
    headers: {
      Authorization: `Token ${apiKey}`,
      'Content-Type': `audio/l16; rate=${sampleRate}; channels=1`,
    },

    body: new Uint8Array(audio.buffer),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`Deepgram HTTP error ${response.status}: ${text || response.statusText}`);
  }

  const data: any = await response.json();
  const channel = data.results?.channels?.[0];
  const alternative = channel?.alternatives?.[0];

  if (!alternative || !alternative.transcript) {
    return null;
  }

  return {
    transcript: alternative.transcript,
    confidence: alternative.confidence ?? 0,
    isFinal: true,
    words: alternative.words,
  };
}

export async function testConnection(): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const apiKey = await getApiKey();

    if (!apiKey) {
      return {
        success: false,
        error: 'No API key configured',
      };
    }

    const validation = await validateApiKey(apiKey);

    return {
      success: validation.isValid,
      error: validation.error,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

export async function isDeepgramReady(): Promise<boolean> {
  try {
    const apiKey = await getApiKey();
    return apiKey !== null && apiKey.trim().length > 0;
  } catch {
    return false;
  }
}
