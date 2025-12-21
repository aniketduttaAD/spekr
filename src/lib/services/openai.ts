import { getOpenAIApiKey } from '$lib/auth/storage';
import type { TranscriptionResult } from '$lib/services/deepgram';

function pcm16ToWavBlob(audio: Int16Array, sampleRate: number): Blob {
  const numChannels = 1;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = audio.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);


  view.setUint32(0, 0x52494646, false);
  view.setUint32(4, 36 + dataSize, true);
  view.setUint32(8, 0x57415645, false);


  view.setUint32(12, 0x666d7420, false);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);


  view.setUint32(36, 0x64617461, false);
  view.setUint32(40, dataSize, true);


  let offset = 44;
  for (let i = 0; i < audio.length; i++, offset += 2) {
    view.setInt16(offset, audio[i], true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export async function transcribeWithOpenAI(
  audio: Int16Array,
  {
    sampleRate = 16000,
    language = 'en',
    model = 'gpt-4o-mini-transcribe',
  }: {
    sampleRate?: number;
    language?: string;
    model?: string;
  } = {}
): Promise<TranscriptionResult | null> {
  const apiKey = await getOpenAIApiKey();
  if (!apiKey) {
    throw new Error('No OpenAI API key configured');
  }

  const wavBlob = pcm16ToWavBlob(audio, sampleRate);
  const form = new FormData();
  form.append('file', wavBlob, 'audio.wav');
  form.append('model', model);
  form.append('response_format', 'json');
  if (language) form.append('language', language);

  const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: form,
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`OpenAI HTTP error ${response.status}: ${text || response.statusText}`);
  }

  const data: any = await response.json();
  const text: string | undefined = data.text;

  if (!text) {
    return null;
  }

  return {
    transcript: text,
    confidence: 0,
    isFinal: true,
  };
}

export async function validateOpenAIApiKey(apiKey: string): Promise<{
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

  if (!trimmedKey.startsWith('sk-')) {
    return {
      isValid: false,
      error: 'OpenAI API key must start with "sk-"',
    };
  }

  if (trimmedKey.length < 20) {
    return {
      isValid: false,
      error: 'API key appears to be too short. Please check your key.',
    };
  }

  try {
    const response = await fetch('https://api.openai.com/v1/models', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${trimmedKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (response.status === 401 || response.status === 403) {
      return {
        isValid: false,
        error: 'Invalid API key. Please check your OpenAI API key.',
      };
    }

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      return {
        isValid: false,
        error: `API key validation failed (${response.status}). ${errorText || 'Please check your OpenAI API key.'}`,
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

