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

  try {
    const response = await fetch('https://api.deepgram.com/v1/projects', {
      method: 'GET',
      headers: {
        Authorization: `Token ${trimmedKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (response.status === 401 || response.status === 403) {
      return {
        isValid: false,
        error: 'Invalid API key. Please check your Deepgram API key.',
      };
    }

    if (!response.ok) {
      return {
        isValid: false,
        error: `API key validation failed (${response.status}). Please check your Deepgram API key.`,
      };
    }

    return {
      isValid: true,
    };
  } catch (error) {
    return {
      isValid: false,
      error: error instanceof Error 
        ? `Failed to validate API key: ${error.message}`
        : 'Failed to validate API key. Please check your internet connection.',
    };
  }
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

  const trimmedApiKey = apiKey.trim();

  if (!trimmedApiKey) {
    throw new Error('API key is empty after trimming');
  }

  if (!audio || audio.length === 0) {
    throw new Error('Audio buffer is empty');
  }

  const params = new URLSearchParams({
    model,
    language,
    punctuate: String(punctuate),
    encoding: 'linear16',
    sample_rate: String(sampleRate),
    channels: '1',
  });

  try {
    const audioBuffer = new Uint8Array(audio.buffer);
    
    const response = await fetch(`https://api.deepgram.com/v1/listen?${params.toString()}`, {
      method: 'POST',
      headers: {
        Authorization: `Token ${trimmedApiKey}`,
        'Content-Type': `audio/l16; rate=${sampleRate}; channels=1`,
      },
      body: audioBuffer,
    });

    if (!response.ok) {
      let errorText = '';
      try {
        errorText = await response.text();
      } catch {
        errorText = response.statusText || 'Unknown error';
      }
      
      let errorDetails = '';
      try {
        const errorJson = JSON.parse(errorText);
        errorDetails = errorJson.error || errorJson.message || errorText;
      } catch {
        errorDetails = errorText || `HTTP ${response.status}`;
      }
      
      throw new Error(`Deepgram API error (${response.status}): ${errorDetails}`);
    }

    let data: any;
    try {
      data = await response.json();
    } catch (jsonError) {
      throw new Error(`Failed to parse Deepgram response: ${jsonError instanceof Error ? jsonError.message : 'Invalid JSON'}`);
    }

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
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('fetch') || error.message.includes('network') || error.message.includes('Failed to fetch')) {
        throw new Error(`Network error connecting to Deepgram: ${error.message}. Please check your internet connection.`);
      }
      throw error;
    }
    throw new Error(`Unexpected error during transcription: ${String(error)}`);
  }
}

