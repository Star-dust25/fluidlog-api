import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LightPalette, DarkPalette, type ThemePalette } from '@/constants/colors';

// ─── Tipos ─────────────────────────────────────────────────────────────────────

/** Modos que el usuario puede elegir */
export type ThemeMode = 'light' | 'dark' | 'system';

/** Tema efectivo resuelto (sin "system") */
export type EffectiveTheme = 'light' | 'dark';

interface ThemeContextType {
  /** Modo seleccionado por el usuario (light | dark | system) */
  mode: ThemeMode;
  /** Tema resuelto que se aplica realmente (light | dark) */
  effectiveTheme: EffectiveTheme;
  /** Paleta de colores activa */
  colors: ThemePalette;
  /** Cambiar el modo de tema — persiste en AsyncStorage */
  setMode: (mode: ThemeMode) => void;
  /** Atajo: true si el tema efectivo es oscuro */
  isDark: boolean;
  /** true mientras se carga la preferencia de AsyncStorage */
  isLoading: boolean;
}

// ─── Constantes ────────────────────────────────────────────────────────────────

const STORAGE_KEY = '@theme_mode';
const DEFAULT_MODE: ThemeMode = 'system';

// ─── Contexto ──────────────────────────────────────────────────────────────────

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

// ─── Provider ──────────────────────────────────────────────────────────────────

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(DEFAULT_MODE);
  const [isLoading, setIsLoading] = useState(true);

  // Esquema del dispositivo (React Native)
  const systemScheme = useColorScheme();

  // Cargar preferencia guardada al montar
  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored === 'light' || stored === 'dark' || stored === 'system') {
          setModeState(stored);
        }
      } catch {
        // Si falla, se queda con el default "system"
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  // Guardar y actualizar modo
  const setMode = useCallback(async (newMode: ThemeMode) => {
    setModeState(newMode);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, newMode);
    } catch {
      // Fallo silencioso — la preferencia se mantiene en memoria
    }
  }, []);

  // Resolver tema efectivo
  const effectiveTheme: EffectiveTheme = useMemo(() => {
    if (mode === 'system') {
      return systemScheme === 'dark' ? 'dark' : 'light';
    }
    return mode;
  }, [mode, systemScheme]);

  const isDark = effectiveTheme === 'dark';
  const colors = isDark ? DarkPalette : LightPalette;

  const value = useMemo<ThemeContextType>(
    () => ({ mode, effectiveTheme, colors, setMode, isDark, isLoading }),
    [mode, effectiveTheme, colors, setMode, isDark, isLoading],
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

// ─── Hook ──────────────────────────────────────────────────────────────────────

/**
 * Hook para acceder al sistema de temas.
 *
 * @example
 * const { colors, isDark, setMode } = useTheme();
 * <View style={{ backgroundColor: colors.background }}>
 *   <Text style={{ color: colors.text }}>Hola</Text>
 * </View>
 */
export function useTheme(): ThemeContextType {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme debe usarse dentro de un <ThemeProvider>');
  }
  return context;
}
