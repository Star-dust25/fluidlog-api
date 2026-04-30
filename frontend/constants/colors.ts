// Colores del tema
export const COLORS = {
  primary: {
    DEFAULT: '#315762', // Casal
    dark: '#274650',
    light: '#416975',
  },
  secondary: {
    DEFAULT: '#EFEFEF', // Gallery
    dark: '#E0E0E0',
    light: '#F5F5F5',
  },
  white: '#FFFFFF',
  black: '#000000',
  gray: {
    50: '#F9FAFB',
    100: '#F3F4F6',
    200: '#E5E7EB',
    300: '#D1D5DB',
    400: '#9CA3AF',
    500: '#6B7280',
    600: '#4B5563',
    700: '#374151',
    800: '#1F2937',
    900: '#111827',
  },
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  info: '#3B82F6',
} as const;

// ─── Paleta semántica modo claro ───────────────────────────────────────────────
export const LightPalette = {
  // Fondos
  background: '#F3F4F6',
  surface: '#FFFFFF',
  surfaceAlt: '#EFEFEF',

  // Primario
  primary: '#315762',
  primaryDark: '#1C3D47',
  primaryLight: '#416975',

  // Textos
  text: '#111827',
  textSecondary: '#374151',
  textMuted: '#6B7280',
  textOnPrimary: '#FFFFFF',

  // Bordes y divisores
  border: '#E5E7EB',
  borderStrong: '#D1D5DB',
  divider: '#F3F4F6',

  // Tab bar
  tabBar: '#FFFFFF',
  tabActive: '#315762',
  tabInactive: '#9CA3AF',

  // Estado
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  info: '#3B82F6',

  // Componentes específicos
  avatarBg: '#E0F2F1',
  roleBadgeBg: '#F0FDF4',
  roleBadgeBorder: '#D1FAE5',
  roleBadgeText: '#0D9488',
  logoutBg: '#FFF5F5',
  logoutBorder: '#FECACA',
  warningBg: '#FFFBEB',
  warningBorder: '#FDE68A',

  // Overlay
  overlay: 'rgba(0, 0, 0, 0.5)',
  shadow: '#000000',

  // Accent
  accent: '#F97316',
} as const;

// ─── Paleta semántica modo oscuro — Deep Jewel Tones ───────────────────────────
export const DarkPalette = {
  // Fondos
  background: '#1A1A1A',     // rich black
  surface: '#2E2E2E',        // elevated surface (más claro para contraste)
  surfaceAlt: '#1E1E1E',     // alternative surface

  // Primario — purple
  primary: '#472682',        // purple
  primaryDark: '#381f66',    // deeper purple
  primaryLight: '#5A3399',   // lighter purple

  // Textos — alto contraste para accesibilidad
  text: '#F0F0F0',           // off-white
  textSecondary: '#E8E8E8',  // casi blanco
  textMuted: '#D0D0D0',      // gris claro legible
  textOnPrimary: '#F0F0F0',  // off-white on primary

  // Bordes y divisores — visibles contra surface
  border: '#4A4A4A',         // borde visible
  borderStrong: '#5A5A5A',   // borde fuerte
  divider: '#3A3A3A',        // divisor visible

  // Tab bar
  tabBar: '#1E1E1E',         // dark tab bar
  tabActive: '#472682',      // purple (mismo que primary)
  tabInactive: '#C0C0C0',    // gris claro legible

  // Estado
  success: '#2c5c2c',        // verde oscuro
  warning: '#FBBF24',        // amber
  error: '#9B2335',          // rojo vino oscuro
  info: '#60A5FA',           // soft blue

  // Componentes específicos
  avatarBg: '#2A1F3D',       // purple tinted bg
  roleBadgeBg: '#2A1A24',    // deep ruby tinted bg
  roleBadgeBorder: '#822659',// deep ruby border
  roleBadgeText: '#D4A0B9',  // soft ruby text
  logoutBg: '#2A1A1A',       // dark red bg
  logoutBorder: '#7F1D1D',   // dark red border
  warningBg: '#2A2000',      // dark yellow bg
  warningBorder: '#7F6D00',  // dark yellow border

  // Overlay
  overlay: 'rgba(0, 0, 0, 0.75)',
  shadow: '#000000',

  // Accent — deep ruby
  accent: '#822659',         // deep ruby (accent 2)
} as const;

/** Tipo de una paleta de tema — mismas claves en light y dark */
export type ThemePalette = { [K in keyof typeof LightPalette]: string };
