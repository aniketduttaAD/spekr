export type CommandType = 'open' | 'unknown';

export interface ParsedCommand {
  type: CommandType;
  appName: string;
  originalText: string;
  confidence: number;
}

export function parseCommand(text: string): ParsedCommand | null {
  if (!text || text.trim().length === 0) {
    return null;
  }

  const trimmed = text.trim();
  const normalized = trimmed.toLowerCase();
  
  const words = trimmed.split(/\s+/);
  const firstWord = words[0]?.toLowerCase();
  const isOpenCommand = firstWord === 'open' || firstWord === 'launch' || firstWord === 'start';
  
  const openPatterns = [
    /^(?:open|launch|start)\s+(.+)$/i,
    /^(?:open|launch|start)\s+(?:the\s+)?(.+)$/i
  ];
  
  for (const pattern of openPatterns) {
    const match = normalized.match(pattern);
    if (match && match[1]) {
      return {
        type: 'open',
        appName: match[1].trim(),
        originalText: text,
        confidence: isOpenCommand ? 0.95 : 0.9
      };
    }
  }
  
  if (isOpenCommand && words.length > 1) {
    const appName = words.slice(1).join(' ');
    return {
      type: 'open',
      appName: appName.trim(),
      originalText: text,
      confidence: 0.85
    };
  }

  const commonAppNames = [
    'chrome', 'firefox', 'safari', 'edge', 'brave',
    'code', 'vscode', 'visual studio code',
    'slack', 'discord', 'teams',
    'spotify', 'music',
    'notes', 'notepad',
    'terminal', 'iterm', 'hyper',
    'finder', 'explorer',
    'mail', 'outlook', 'gmail',
    'calendar', 'reminders',
    'photos', 'pictures',
    'settings', 'preferences'
  ];

  for (const appName of commonAppNames) {
    if (normalized.includes(appName)) {
      return {
        type: 'open',
        appName: appName,
        originalText: text,
        confidence: 0.7
      };
    }
  }

  return null;
}

export function isCommand(text: string): boolean {
  return parseCommand(text) !== null;
}

export function isQuestion(text: string): boolean {
  if (!text || text.trim().length === 0) {
    return false;
  }

  const trimmed = text.trim();
  const normalized = trimmed.toLowerCase();
  
  const questionPatterns = [
    /^(what|why|how|when|where|who|which|whose|whom|can|could|should|would|will|is|are|was|were|do|does|did|has|have|had)\s+/i,
    /^(what|why|how|when|where|who|which|whose|whom)\s+(is|are|was|were|do|does|did|has|have|had|can|could|should|would|will)\s+/i
  ];
  
  for (const pattern of questionPatterns) {
    if (pattern.test(normalized)) {
      return true;
    }
  }
  
  if (normalized.endsWith('?')) {
    return true;
  }
  
  return false;
}

export function extractQuestion(text: string): string | null {
  if (!isQuestion(text)) {
    return null;
  }
  
  return text.trim().replace(/\?+$/, '').trim();
}

export function normalizeAppName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(the|a|an)\s+/i, '');
}

