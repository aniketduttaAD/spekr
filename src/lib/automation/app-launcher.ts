import { Command } from '@tauri-apps/plugin-shell';
import { detectPlatform, type Platform } from '$lib/permissions/platform';
import { normalizeAppName } from './command-parser';
import { open } from '@tauri-apps/plugin-shell';
import { invoke } from '@tauri-apps/api/core';

export interface AppInfo {
  name: string;
  displayName: string;
  path?: string;
}

export async function launchApp(appName: string): Promise<boolean> {
  try {
    const platform = detectPlatform();
    const normalizedName = normalizeAppName(appName);
    
    let success = await tryLaunchApp(normalizedName, platform);
    
    if (success) {
      console.log(`✓ Launched app: ${appName}`);
      return true;
    }
    
    if (platform === 'macos') {
      const discoveredApp = await discoverAndMatchApp(normalizedName);
      if (discoveredApp) {
        success = await tryLaunchApp(discoveredApp, platform);
        if (success) {
          console.log(`✓ Launched app: ${discoveredApp} (matched from ${appName})`);
          return true;
        }
      }
    }
    
    const fuzzyMatch = await findAppByName(normalizedName, platform);
    if (fuzzyMatch) {
      success = await tryLaunchApp(fuzzyMatch, platform);
      if (success) {
        console.log(`✓ Launched app: ${fuzzyMatch} (fuzzy matched from ${appName})`);
        return true;
      }
    }
    
    console.warn(`✗ Could not find or launch app: ${appName}, falling back to browser search`);
    return await openBrowserWithSearch(appName);
  } catch (error) {
    console.error(`Failed to launch app ${appName}:`, error);
    return await openBrowserWithSearch(appName);
  }
}

export async function switchToApp(appName: string): Promise<boolean> {
  try {
    const platform = detectPlatform();
    const normalizedName = normalizeAppName(appName);
    
    if (platform === 'macos') {
      return await switchToAppMacOS(normalizedName);
    }
    
    return await launchApp(appName);
  } catch (error) {
    console.error(`Failed to switch to app ${appName}:`, error);
    return false;
  }
}

export async function closeApp(appName: string): Promise<boolean> {
  try {
    const platform = detectPlatform();
    const normalizedName = normalizeAppName(appName);
    
    if (platform === 'macos') {
      return await closeAppMacOS(normalizedName);
    }
    
    if (platform === 'windows') {
      return await closeAppWindows(normalizedName);
    }
    
    if (platform === 'linux') {
      return await closeAppLinux(normalizedName);
    }
    
    return false;
  } catch (error) {
    console.error(`Failed to close app ${appName}:`, error);
    return false;
  }
}

async function tryLaunchApp(appName: string, platform: Platform): Promise<boolean> {
  try {
    if (platform === 'macos') {
      return await launchAppMacOS(appName);
    } else if (platform === 'windows') {
      const windowsApp = mapWindowsAppName(appName);
      try {
        await open(windowsApp);
        return true;
      } catch {
        const command = Command.create('cmd', ['/c', 'start', '', windowsApp]);
        const child = await command.execute();
        return child.code === 0;
      }
    } else if (platform === 'linux') {
      const linuxApp = mapLinuxAppName(appName);
      try {
        const command = Command.create('gtk-launch', [linuxApp]);
        const child = await command.execute();
        return child.code === 0;
      } catch {
        try {
          await open(linuxApp);
          return true;
        } catch {
          return false;
        }
      }
    }
    
    return false;
  } catch (error) {
    console.error(`Failed to launch app ${appName}:`, error);
    return false;
  }
}

async function findAppByName(appName: string, platform: Platform): Promise<string | null> {
  const appMappings: Record<string, Partial<Record<Platform, string[]>>> = {
    'chrome': {
      macos: ['Google Chrome', 'Chrome'],
      windows: ['chrome', 'Google Chrome'],
      linux: ['google-chrome', 'chrome', 'chromium']
    },
    'firefox': {
      macos: ['Firefox'],
      windows: ['firefox'],
      linux: ['firefox']
    },
    'safari': {
      macos: ['Safari'],
      windows: [],
      linux: []
    },
    'code': {
      macos: ['Visual Studio Code', 'Code'],
      windows: ['Code', 'Visual Studio Code'],
      linux: ['code', 'visual-studio-code']
    },
    'vscode': {
      macos: ['Visual Studio Code', 'Code'],
      windows: ['Code', 'Visual Studio Code'],
      linux: ['code', 'visual-studio-code']
    },
    'visual studio code': {
      macos: ['Visual Studio Code', 'Code'],
      windows: ['Code', 'Visual Studio Code'],
      linux: ['code', 'visual-studio-code']
    },
    'slack': {
      macos: ['Slack'],
      windows: ['Slack'],
      linux: ['slack']
    },
    'spotify': {
      macos: ['Spotify'],
      windows: ['Spotify'],
      linux: ['spotify']
    },
    'terminal': {
      macos: ['Terminal', 'iTerm'],
      windows: ['cmd', 'powershell'],
      linux: ['gnome-terminal', 'konsole', 'xterm']
    },
    'finder': {
      macos: ['Finder'],
      windows: ['explorer'],
      linux: ['nautilus', 'dolphin', 'thunar']
    },
    'notes': {
      macos: ['Notes'],
      windows: ['notepad'],
      linux: ['gedit', 'kate', 'nano']
    },
    'mail': {
      macos: ['Mail'],
      windows: ['outlook', 'mail'],
      linux: ['thunderbird', 'evolution']
    },
    'settings': {
      macos: ['System Preferences', 'System Settings'],
      windows: ['ms-settings:'],
      linux: ['gnome-control-center', 'systemsettings']
    }
  };

  const normalized = normalizeAppName(appName);
  const mapping = appMappings[normalized];
  
  if (mapping) {
    const platformApps = mapping[platform];
    if (platformApps && platformApps.length > 0) {
      return platformApps[0];
    }
  }

  return appName;
}

function mapWindowsAppName(appName: string): string {
  const mappings: Record<string, string> = {
    'chrome': 'chrome.exe',
    'firefox': 'firefox.exe',
    'code': 'code.exe',
    'slack': 'slack.exe',
    'spotify': 'spotify.exe',
    'terminal': 'cmd.exe',
    'explorer': 'explorer.exe',
    'notepad': 'notepad.exe',
    'mail': 'outlook.exe'
  };

  return mappings[appName.toLowerCase()] || appName;
}

function mapLinuxAppName(appName: string): string {
  const mappings: Record<string, string> = {
    'chrome': 'google-chrome',
    'firefox': 'firefox',
    'code': 'code',
    'slack': 'slack',
    'spotify': 'spotify',
    'terminal': 'gnome-terminal',
    'finder': 'nautilus',
    'notes': 'gedit',
    'mail': 'thunderbird'
  };

  return mappings[appName.toLowerCase()] || appName;
}

async function launchAppMacOS(appName: string): Promise<boolean> {
  try {
    const success = await invoke<boolean>('launch_app_macos', { appName });
    return success;
  } catch (error) {
    console.error(`Failed to launch app ${appName} on macOS:`, error);
    return false;
  }
}

async function switchToAppMacOS(appName: string): Promise<boolean> {
  try {
    const script = `tell application "${appName}" to activate`;
    const command = Command.create('osascript', ['-e', script]);
    const child = await command.execute();
    return child.code === 0;
  } catch (error) {
    console.error(`Failed to switch to app ${appName} on macOS:`, error);
    return false;
  }
}

async function closeAppMacOS(appName: string): Promise<boolean> {
  try {
    const script = `tell application "${appName}" to quit`;
    const command = Command.create('osascript', ['-e', script]);
    const child = await command.execute();
    return child.code === 0;
  } catch (error) {
    console.error(`Failed to close app ${appName} on macOS:`, error);
    return false;
  }
}

async function closeAppWindows(appName: string): Promise<boolean> {
  try {
    const exeName = mapWindowsAppName(appName);
    const command = Command.create('taskkill', ['/F', '/IM', exeName]);
    const child = await command.execute();
    return child.code === 0;
  } catch (error) {
    console.error(`Failed to close app ${appName} on Windows:`, error);
    return false;
  }
}

async function closeAppLinux(appName: string): Promise<boolean> {
  try {
    const processName = mapLinuxAppName(appName);
      try {
        const command = Command.create('killall', [processName]);
        const child = await command.execute();
        if (child.code === 0) return true;
      } catch {
        try {
          const command = Command.create('pkill', [processName]);
          const child = await command.execute();
        return child.code === 0;
      } catch {
        return false;
      }
    }
    return false;
  } catch (error) {
    console.error(`Failed to close app ${appName} on Linux:`, error);
    return false;
  }
}

async function discoverInstalledApps(): Promise<string[]> {
  try {
    const platform = detectPlatform();
    if (platform !== 'macos') {
      return [];
    }
    
    const apps = await invoke<string[]>('discover_installed_apps');
    return apps || [];
  } catch (error) {
    console.error('Failed to discover installed apps:', error);
    return [];
  }
}

async function discoverAndMatchApp(searchName: string): Promise<string | null> {
  try {
    const installedApps = await discoverInstalledApps();
    if (installedApps.length === 0) {
      return null;
    }
    
    const normalizedSearch = normalizeAppName(searchName);
    
    for (const app of installedApps) {
      if (normalizeAppName(app) === normalizedSearch) {
        return app;
      }
    }
    
    for (const app of installedApps) {
      const normalizedApp = normalizeAppName(app);
      if (normalizedApp.includes(normalizedSearch) || normalizedSearch.includes(normalizedApp)) {
        return app;
      }
    }
    
    for (const app of installedApps) {
      const normalizedApp = normalizeAppName(app);
      if (normalizedApp.startsWith(normalizedSearch) || normalizedSearch.startsWith(normalizedApp)) {
        return app;
      }
    }
    
    const searchWords = normalizedSearch.split(/\s+/);
    for (const app of installedApps) {
      const normalizedApp = normalizeAppName(app);
      const appWords = normalizedApp.split(/\s+/);
      
      const allWordsMatch = searchWords.every(word => 
        appWords.some(appWord => appWord.includes(word) || word.includes(appWord))
      );
      
      if (allWordsMatch && searchWords.length > 0) {
        return app;
      }
    }
    
    return null;
  } catch (error) {
    console.error('Failed to discover and match app:', error);
    return null;
  }
}

export async function openBrowserWithSearch(query: string): Promise<boolean> {
  try {
    const success = await invoke<boolean>('open_browser_with_search', { query });
    return success;
  } catch (error) {
    console.error('Failed to open browser with search:', error);
    try {
      const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
      await open(searchUrl);
      return true;
    } catch (fallbackError) {
      console.error('Fallback browser open also failed:', fallbackError);
      return false;
    }
  }
}

