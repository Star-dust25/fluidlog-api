import { Platform } from 'react-native';
import { COLORS } from './colors';

export const ThemeColors = {
  light: {
    text: COLORS.gray[900],
    background: COLORS.white,
    tint: COLORS.primary.DEFAULT,
    icon: COLORS.gray[500],
    tabIconDefault: COLORS.gray[500],
    tabIconSelected: COLORS.primary.DEFAULT,
  },
  dark: {
    text: COLORS.gray[100],
    background: COLORS.gray[900],
    tint: COLORS.primary.light,
    icon: COLORS.gray[400],
    tabIconDefault: COLORS.gray[400],
    tabIconSelected: COLORS.primary.light,
  },
};

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
