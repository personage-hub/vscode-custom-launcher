export interface Hsl {
  h: number; // 0..360
  s: number; // 0..1
  l: number; // 0..1
}

export interface ColorSettings {
  colorWindowChrome: boolean;
  tintBackgrounds: boolean;
  tintStrength: number; // saturation of the background tint, 0..1
}

const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));

export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) {
    throw new Error(`Invalid color: ${hex}`);
  }
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function isHex(value: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(value.trim());
}

export function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
}

export function hexToHsl(hex: string): Hsl {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) {
    return { h: 0, s: 0, l };
  }
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) {
    h = (g - b) / d + (g < b ? 6 : 0);
  } else if (max === g) {
    h = (b - r) / d + 2;
  } else {
    h = (r - g) / d + 4;
  }
  return { h: h * 60, s, l };
}

export function hslToHex({ h, s, l }: Hsl): string {
  const hue = (((h % 360) + 360) % 360) / 360;
  s = clamp(s);
  l = clamp(l);
  if (s === 0) {
    const v = l * 255;
    return rgbToHex(v, v, v);
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number): number => {
    t = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return rgbToHex(channel(hue + 1 / 3) * 255, channel(hue) * 255, channel(hue - 1 / 3) * 255);
}

export function adjustLightness(hex: string, delta: number): string {
  const c = hexToHsl(hex);
  return hslToHex({ ...c, l: c.l + delta });
}

/** Relative luminance (WCAG) to pick readable foregrounds. */
export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function foregroundFor(hex: string): string {
  return luminance(hex) > 0.35 ? '#15202b' : '#e7e7e7';
}

/** Muted defaults: low saturation, dark enough for light text. */
export const MUTED = { s: 0.26, l: 0.29 };

export function mutedColor(hue: number, variant = 0): string {
  return hslToHex({ h: hue, s: MUTED.s, l: MUTED.l + (variant % 2 === 0 ? -0.02 : 0.02) });
}

export const PRESET_HUES = [0, 20, 35, 50, 75, 100, 125, 150, 170, 190, 205, 220, 235, 255, 275, 295, 315, 335];

export function presetPalette(): string[] {
  return [...PRESET_HUES.map((h) => mutedColor(h, 1)), '#454545'];
}

/** Dark Modern backgrounds and the keys that use them. */
export const TINT_BASES: Record<string, string[]> = {
  '#1f1f1f': [
    'editor.background',
    'editorGutter.background',
    'editorStickyScroll.background',
    'breadcrumb.background',
    'tab.activeBackground',
    'tab.unfocusedActiveBackground',
    'tab.hoverBackground',
  ],
  '#181818': [
    'sideBar.background',
    'sideBarSectionHeader.background',
    'sideBarStickyScroll.background',
    'editorGroupHeader.tabsBackground',
    'tab.inactiveBackground',
    'tab.unfocusedInactiveBackground',
    'panel.background',
    'panelStickyScroll.background',
    'terminal.background',
  ],
  '#202020': ['editorWidget.background'],
  '#222222': ['quickInput.background'],
};

export const CHROME_KEYS = [
  'activityBar.activeBackground',
  'activityBar.background',
  'activityBar.foreground',
  'activityBar.inactiveForeground',
  'activityBarBadge.background',
  'activityBarBadge.foreground',
  'commandCenter.border',
  'sash.hoverBorder',
  'statusBar.background',
  'statusBar.foreground',
  'statusBarItem.hoverBackground',
  'statusBarItem.remoteBackground',
  'statusBarItem.remoteForeground',
  'titleBar.activeBackground',
  'titleBar.activeForeground',
  'titleBar.inactiveBackground',
  'titleBar.inactiveForeground',
];

/** Every key this extension (or Peacock before it) may own in workbench.colorCustomizations. */
export const MANAGED_KEYS = new Set<string>([
  ...CHROME_KEYS,
  ...Object.values(TINT_BASES).flat(),
  'activityBar.activeBorder',
  'activityBarTop.activeBackground',
  'activityBarTop.activeBorder',
  'activityBarTop.background',
  'activityBarTop.foreground',
  'activityBarTop.inactiveForeground',
  'commandCenter.foreground',
  'editorGroup.border',
  'panel.border',
  'statusBar.border',
  'statusBar.debuggingBackground',
  'statusBar.debuggingBorder',
  'statusBar.debuggingForeground',
  'statusBar.inactiveBackground',
  'tab.activeBorder',
  'titleBar.border',
]);

export function chromeColors(color: string): Record<string, string> {
  const fg = foregroundFor(color);
  const lighter = adjustLightness(color, 0.05);
  const badge = hslToHex({ ...hexToHsl(color), h: hexToHsl(color).h + 180, l: hexToHsl(color).l + 0.15 });
  return {
    'activityBar.activeBackground': lighter,
    'activityBar.background': lighter,
    'activityBar.foreground': fg,
    'activityBar.inactiveForeground': fg + '99',
    'activityBarBadge.background': badge,
    'activityBarBadge.foreground': foregroundFor(badge),
    'commandCenter.border': fg + '99',
    'sash.hoverBorder': lighter,
    'statusBar.background': color,
    'statusBar.foreground': fg,
    'statusBarItem.hoverBackground': adjustLightness(color, 0.1),
    'statusBarItem.remoteBackground': color,
    'statusBarItem.remoteForeground': fg,
    'titleBar.activeBackground': color,
    'titleBar.activeForeground': fg,
    'titleBar.inactiveBackground': color + '99',
    'titleBar.inactiveForeground': fg + '99',
  };
}

export function tintColor(base: string, color: string, strength: number): string {
  const { h, s } = hexToHsl(color);
  const sat = s > 0.02 ? clamp(strength) : 0;
  return hslToHex({ h, s: sat, l: hexToHsl(base).l });
}

export function tintColors(color: string, strength: number): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [base, keys] of Object.entries(TINT_BASES)) {
    const value = tintColor(base, color, strength);
    for (const key of keys) {
      out[key] = value;
    }
  }
  return out;
}

export function colorCustomizations(color: string | undefined, settings: ColorSettings): Record<string, string> {
  if (!color) {
    return {};
  }
  return {
    ...(settings.colorWindowChrome ? chromeColors(color) : {}),
    ...(settings.tintBackgrounds ? tintColors(color, settings.tintStrength) : {}),
  };
}
