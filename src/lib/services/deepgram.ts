import { createClient } from '@deepgram/sdk';
import { getApiKey } from '$lib/auth/storage';

export interface TranscriptionResult {
  transcript: string;
  confidence: number;
  isFinal: boolean;
}

export interface DeepgramError {
  message: string;
  code?: string;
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
