/**
 * custom-icons.tsx
 * Iconos SVG personalizados para pantallas internas de la app.
 * Usa react-native-svg para compatibilidad con iOS, Android y Web.
 */

import React from 'react';
import Svg, { Path, G, Circle } from 'react-native-svg';

interface IconProps {
  size: number;
  color: string;
}

// ─── Perfil ───────────────────────────────────────────────────────────────────
// mdi:account-badge  (fill 24×24)
export function PerfilIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M14 19.5c0-2 1.1-3.8 2.7-4.7c-1.3-.5-2.9-.8-4.7-.8c-4.4 0-8 1.8-8 4v2h10zm5.5-3.5c-1.9 0-3.5 1.6-3.5 3.5s1.6 3.5 3.5 3.5s3.5-1.6 3.5-3.5s-1.6-3.5-3.5-3.5M16 8c0 2.2-1.8 4-4 4s-4-1.8-4-4s1.8-4 4-4s4 1.8 4 4"
      />
    </Svg>
  );
}

// ─── Dashboard ────────────────────────────────────────────────────────────────

// Ingresos Hoy — StreamlineUltimateMonetizationTouchCoinBold  (fill 24×24)
export function IngresosHoyIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M8.5 17a8.5 8.5 0 0 0 3.86-.93a.24.24 0 0 0 .14-.22V14a3 3 0 0 1 3-3a2.8 2.8 0 0 1 .82.12a.24.24 0 0 0 .31-.17A8.3 8.3 0 0 0 17 8.5A8.5 8.5 0 1 0 8.5 17m1.75-8H7.08a2.34 2.34 0 0 1 0-4.67h.59a.25.25 0 0 0 .25-.25V3.5a.75.75 0 0 1 1.5 0v.58a.25.25 0 0 0 .25.25h2.16a.75.75 0 0 1 0 1.5H7.08a.84.84 0 0 0-.83.84a.83.83 0 0 0 .83.83h3.17a2.34 2.34 0 0 1 0 4.67h-.58a.25.25 0 0 0-.25.25V13a.75.75 0 0 1-1.5 0v-.58a.25.25 0 0 0-.25-.25H5.5a.75.75 0 0 1 0-1.5h4.75a.84.84 0 0 0 .83-.84a.83.83 0 0 0-.83-.83"
      />
      <Path
        fill={color}
        d="M14 21.16a.24.24 0 0 1-.16.23a.26.26 0 0 1-.28-.06L12 19.54a1.5 1.5 0 0 0-2.31 1.91l2.24 2.47a.23.23 0 0 0 .18.08h11.64a.25.25 0 0 0 .25-.25V22.5a4 4 0 0 0-4-4h-2.75a.25.25 0 0 1-.25-.25V14a1.5 1.5 0 0 0-3 0Z"
      />
    </Svg>
  );
}

// Egresos Hoy — hugeicons:reverse-withdrawal-02  (stroke 24×24)
export function EgresosHoyIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G fill="none" stroke={color} strokeWidth={1.5}>
        <Path
          strokeLinecap="round"
          d="M12 10.999c-1.105 0-2 .67-2 1.499c0 .827.895 1.498 2 1.498s2 .671 2 1.499c0 .827-.895 1.498-2 1.498M12 11c.87 0 1.612.417 1.886.999m-1.886-1V10m0 6.993c-.87 0-1.612-.417-1.886-.999m1.886 1L12.003 18"
        />
        <Path
          strokeLinecap="round"
          d="M21 11a1.5 1.5 0 0 0 .414-.305C22 10.089 22 9.11 22 7.152s0-2.936-.586-3.544S19.886 3 18 3H6c-1.886 0-2.828 0-3.414.608S2 5.195 2 7.152s0 2.936.586 3.543q.18.188.414.305"
        />
        <Circle cx={12} cy={14} r={7} />
        <Path strokeLinecap="round" strokeLinejoin="round" d="M5 7h14" />
      </G>
    </Svg>
  );
}

// Balance del Día — mdi:scale-balance  (fill 24×24)
export function BalanceDiaIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M12 3c-1.27 0-2.4.8-2.82 2H3v2h1.95L2 14c-.47 2 1 3 3.5 3s4.06-1 3.5-3L6.05 7h3.12c.33.85.98 1.5 1.83 1.83V20H2v2h20v-2h-9V8.82c.85-.32 1.5-.97 1.82-1.82h3.13L15 14c-.47 2 1 3 3.5 3s4.06-1 3.5-3l-2.95-7H21V5h-6.17C14.4 3.8 13.27 3 12 3m0 2a1 1 0 0 1 1 1a1 1 0 0 1-1 1a1 1 0 0 1-1-1a1 1 0 0 1 1-1m-6.5 5.25L7 14H4zm13 0L20 14h-3z"
      />
    </Svg>
  );
}

// Stock para Venta — ep:sell  (fill 1024×1024)
export function StockVentaIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024">
      <Path
        fill={color}
        d="M704 288h131a32 32 0 0 1 31.9 28.8L886.4 512H822l-16-160H704v96a32 32 0 1 1-64 0v-96H384v96a32 32 0 0 1-64 0v-96H218l-51.3 512H512v64H131.3a32 32 0 0 1-31.8-35.2l57.6-576A32 32 0 0 1 189 288h131v-22.3C320 154.7 405.5 64 512 64s192 90.7 192 201.7zm-64 0v-22.3c0-76.5-57.7-137.7-128-137.7s-128 61.2-128 137.7V288zm201.4 483.8L768 698.5V928a32 32 0 1 1-64 0V698.5l-73.3 73.3a32 32 0 1 1-45.3-45.2l128-128a32 32 0 0 1 45.3 0l128 128a32 32 0 1 1-45.3 45.2"
      />
    </Svg>
  );
}

// Envases Prestados — material-symbols:change-circle-rounded  (fill 24×24)
export function EnvasesPrestadosIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M12.075 15.475q-.725.025-1.387-.237t-1.163-.763t-.763-1.125t-.262-1.325q0-.25.025-.487t.1-.463q.1-.3-.012-.6t-.388-.425q-.3-.125-.587 0t-.388.425q-.125.375-.187.75T7 12q0 1 .388 1.913t1.087 1.612q.675.7 1.588 1.075t1.887.4l-.425.425q-.225.225-.225.525t.225.525t.525.225t.525-.225l1.6-1.6q.3-.3.3-.7t-.3-.7l-1.6-1.6q-.225-.225-.525-.225t-.525.225t-.225.525t.225.525zM11.9 8.5q.725 0 1.4.263t1.175.762t.763 1.125t.262 1.325q0 .25-.025.487t-.1.463q-.1.3.013.612t.387.438q.3.125.588 0t.387-.425q.125-.375.188-.763T17 12q0-1-.363-1.912T15.55 8.45q-.7-.7-1.612-1.062t-1.888-.363l.45-.45q.2-.225.2-.525t-.225-.525t-.525-.225t-.525.225l-1.6 1.6q-.3.3-.3.7t.3.7l1.6 1.6q.225.225.525.225t.525-.225t.225-.525t-.225-.525zM12 22q-2.075 0-3.9-.788t-3.175-2.137T2.788 15.9T2 12t.788-3.9t2.137-3.175T8.1 2.788T12 2t3.9.788t3.175 2.137T21.213 8.1T22 12t-.788 3.9t-2.137 3.175t-3.175 2.138T12 22"
      />
    </Svg>
  );
}

// ─── Productos ────────────────────────────────────────────────────────────────

// Botón Préstamos de Envases — icon-park-outline:transform  (stroke 48×48)
export function PrestamosEnvasesIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <G
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={4}
      >
        <Circle cx={13.715} cy={13.714} r={6.857} />
        <Circle cx={34.286} cy={34.285} r={6.857} />
        <Path d="M24.001 44c-11.046 0-20-8.954-20-20l6.667 3.333M24.001 4c11.046 0 20 8.954 20 20l-6.667-3.333" />
      </G>
    </Svg>
  );
}

// Lápiz / Editar — mynaui:pencil  (stroke 24×24)
export function LapizEditarIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M8.8 20.199A2.73 2.73 0 0 1 6.869 21H3v-3.844c0-.724.288-1.419.8-1.931m5 4.974l-5-4.974m5 4.974l9.974-9.978M3.8 15.225l9.984-9.995m0 0l1.426-1.428a2.733 2.733 0 0 1 3.867-.001l1.126 1.127a2.733 2.733 0 0 1 0 3.865l-1.428 1.428M13.783 5.23l4.991 4.991"
      />
    </Svg>
  );
}

// Tipo: Balón de Gas — FluentGasPropane16Regular  (fill 16×16 viewBox)
export function BalonGasIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Path
        fill={color}
        d="M11.5 1a.5.5 0 0 1 0 1H11v3.05a2.5 2.5 0 0 1 2 2.45v4a2.5 2.5 0 0 1-2.5 2.5h-5A2.5 2.5 0 0 1 3 11.5v-4a2.5 2.5 0 0 1 2-2.45V2h-.5a.5.5 0 0 1 0-1zM4 11.5A1.5 1.5 0 0 0 5.5 13h5a1.5 1.5 0 0 0 1.5-1.5V10H4zM5.5 6A1.5 1.5 0 0 0 4 7.5V9h8V7.5A1.5 1.5 0 0 0 10.5 6zM6 5h1.5V4a.5.5 0 0 1 0-1h1a.5.5 0 0 1 0 1v1H10V2H6z"
      />
    </Svg>
  );
}

// Tipo: Bidón de Agua — MaterialSymbolsWaterDoOutline  (fill 24×24)
export function BidonAguaIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M7.5 15q.425 0 .713-.288T8.5 14t-.288-.712T7.5 13t-.712.288T6.5 14t.288.713T7.5 15M9 12q.425 0 .713-.288T10 11t-.288-.712T9 10t-.712.288T8 11t.288.713T9 12m0 6q.425 0 .713-.288T10 17t-.288-.712T9 16t-.712.288T8 17t.288.713T9 18m1.5-3q.425 0 .713-.288T11.5 14t-.288-.712T10.5 13t-.712.288T9.5 14t.288.713t.712.287m0-6q.425 0 .713-.288T11.5 8t-.288-.712T10.5 7t-.712.288T9.5 8t.288.713T10.5 9m1.5 3q.425 0 .713-.288T13 11t-.288-.712T12 10t-.712.288T11 11t.288.713T12 12m0 6q.425 0 .713-.288T13 17t-.288-.712T12 16t-.712.288T11 17t.288.713T12 18m1.5-3q.425 0 .713-.288T14.5 14t-.288-.712T13.5 13t-.712.288T12.5 14t.288.713t.712.287m0-6q.425 0 .713-.288T14.5 8t-.288-.712T13.5 7t-.712.288T12.5 8t.288.713T13.5 9m1.5 3q.425 0 .713-.288T16 11t-.288-.712T15 10t-.712.288T14 11t.288.713T15 12m0 6q.425 0 .713-.288T16 17t-.288-.712T15 16t-.712.288T14 17t.288.713T15 18m1.5-3q.425 0 .713-.288T17.5 14t-.288-.712T16.5 13t-.712.288T15.5 14t.288.713t.712.287M6.288 19.65Q4 17.3 4 13.8q0-2.5 1.988-5.437T12 2q4.025 3.425 6.013 6.363T20 13.8q0 3.5-2.287 5.85T12 22t-5.712-2.35M16.3 18.238Q18 16.475 18 13.8q0-1.825-1.513-4.125T12 4.65Q9.025 7.375 7.513 9.675T6 13.8q0 2.675 1.7 4.438T12 20t4.3-1.763M12 12"
      />
    </Svg>
  );
}

// ─── Ventas ───────────────────────────────────────────────────────────────────

// Total General — SiGlyphWallet  (fill 17×16, fillRule evenodd)
export function TotalGeneralIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 17 16">
      <Path
        fill={color}
        fillRule="evenodd"
        d="M8.988 10.635V8.327c0-.749.573-1.358 1.279-1.358h4.697V5.531c0-.682-.404-1.252-.957-1.438v.001l-1.651-.014l-.02-.058H4.925l-.141.048l-2.614-.002l-.005-.021c-.636.12-1.148.696-1.148 1.437v7.953c0 .832.648 1.555 1.391 1.555h11.214c.743 0 1.343-.676 1.343-1.508v-1.453h-4.697c-.706 0-1.28-.647-1.28-1.396"
      />
      <Path
        fill={color}
        fillRule="evenodd"
        d="M15.996 8.061h-5.007c-.529 0-.958.468-.958 1.045v.816c0 .576.429 1.044.958 1.044h5.007c.529 0 .959-.468.959-1.044v-.816c0-.578-.43-1.045-.959-1.045m-2.965 1.955h-2.062V9h2.062zM4.926 4.022l6.631-2.269l.78 2.269h1.285c.135 0 .263.029.386.07L12.619.051L2.049 3.572l.117.476q.119-.024.242-.025z"
      />
    </Svg>
  );
}

// ─── Nueva Venta ──────────────────────────────────────────────────────────────

// Al Contado — MajesticonsMoneyPlusLine  (stroke 24×24)
export function AlContadoIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
      >
        <Path d="M3 10V8a2 2 0 0 1 2-2h2m-4 4c1.333 0 4-.8 4-4m-4 4v4m18-4V8a2 2 0 0 0-2-2h-2m4 4c-1.333 0-4-.8-4-4m4 4v2M7 6h10M3 14v2a2 2 0 0 0 2 2h2m-4-4c1.333 0 4 .8 4 4m0 0h4" />
        <Circle cx={12} cy={12} r={2} />
        <Path d="M18 15v3m0 3v-3m0 0h-3m3 0h3" />
      </G>
    </Svg>
  );
}

// A Crédito — mdi:credit-card-clock-outline  (fill 24×24)
export function ACreditoIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M16 14h1.5v2.82l2.44 1.41l-.75 1.3L16 17.69zm8 3a7 7 0 0 1-7 7c-2.79 0-5.2-1.64-6.33-4H4a2 2 0 0 1-2-2V6c0-1.11.89-2 2-2h16a2 2 0 0 1 2 2v6.1c1.24 1.26 2 2.99 2 4.9m-14 0c0-1.96.81-3.73 2.1-5H4v6h6.07c-.07-.33-.07-.66-.07-1m7-5a5 5 0 0 0-5 5a5 5 0 0 0 5 5a5 5 0 0 0 5-5a5 5 0 0 0-5-5m3-4V6H4v2z"
      />
    </Svg>
  );
}

// ─── Personal ─────────────────────────────────────────────────────────────────

// Teléfono — css.gg:phone  (fill 24×24)
export function GgPhoneIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M22 12A10 10 0 0 0 12 2v2a8 8 0 0 1 7.391 4.938A8 8 0 0 1 20 12z"
      />
      <Path
        fill={color}
        d="M2 10V5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H6a8 8 0 0 0 8 8v-2a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5C7.373 22 2 16.627 2 10"
      />
      <Path
        fill={color}
        d="M17.543 9.704A6 6 0 0 1 18 12h-1.8A4.2 4.2 0 0 0 12 7.8V6a6 6 0 0 1 5.543 3.704"
      />
    </Svg>
  );
}

// Tab Clientes — fa-solid:users-cog  (fill 640×512)
export function FaSolidUsersCogIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 640 512">
      <Path
        fill={color}
        d="M610.5 341.3c2.6-14.1 2.6-28.5 0-42.6l25.8-14.9c3-1.7 4.3-5.2 3.3-8.5c-6.7-21.6-18.2-41.2-33.2-57.4c-2.3-2.5-6-3.1-9-1.4l-25.8 14.9c-10.9-9.3-23.4-16.5-36.9-21.3v-29.8c0-3.4-2.4-6.4-5.7-7.1c-22.3-5-45-4.8-66.2 0c-3.3.7-5.7 3.7-5.7 7.1v29.8c-13.5 4.8-26 12-36.9 21.3l-25.8-14.9c-2.9-1.7-6.7-1.1-9 1.4c-15 16.2-26.5 35.8-33.2 57.4c-1 3.3.4 6.8 3.3 8.5l25.8 14.9c-2.6 14.1-2.6 28.5 0 42.6l-25.8 14.9c-3 1.7-4.3 5.2-3.3 8.5c6.7 21.6 18.2 41.1 33.2 57.4c2.3 2.5 6 3.1 9 1.4l25.8-14.9c10.9 9.3 23.4 16.5 36.9 21.3v29.8c0 3.4 2.4 6.4 5.7 7.1c22.3 5 45 4.8 66.2 0c3.3-.7 5.7-3.7 5.7-7.1v-29.8c13.5-4.8 26-12 36.9-21.3l25.8 14.9c2.9 1.7 6.7 1.1 9-1.4c15-16.2 26.5-35.8 33.2-57.4c1-3.3-.4-6.8-3.3-8.5zM496 368.5c-26.8 0-48.5-21.8-48.5-48.5s21.8-48.5 48.5-48.5s48.5 21.8 48.5 48.5s-21.7 48.5-48.5 48.5M96 224c35.3 0 64-28.7 64-64s-28.7-64-64-64s-64 28.7-64 64s28.7 64 64 64m224 32c1.9 0 3.7-.5 5.6-.6c8.3-21.7 20.5-42.1 36.3-59.2c7.4-8 17.9-12.6 28.9-12.6c6.9 0 13.7 1.8 19.6 5.3l7.9 4.6c.8-.5 1.6-.9 2.4-1.4c7-14.6 11.2-30.8 11.2-48c0-61.9-50.1-112-112-112S208 82.1 208 144s50.1 112 112 112m105.2 194.5c-2.3-1.2-4.6-2.6-6.8-3.9c-8.2 4.8-15.3 9.8-27.5 9.8c-10.9 0-21.4-4.6-28.9-12.6c-18.3-19.8-32.3-43.9-40.2-69.6c-10.7-34.5 24.9-49.7 25.8-50.3q-.15-3.9 0-7.8l-7.9-4.6c-3.8-2.2-7-5-9.8-8.1c-3.3.2-6.5.6-9.8.6c-24.6 0-47.6-6-68.5-16h-8.3C179.6 288 128 339.6 128 403.2V432c0 26.5 21.5 48 48 48h255.4c-3.7-6-6.2-12.8-6.2-20.3zM173.1 274.6C161.5 263.1 145.6 256 128 256H64c-35.3 0-64 28.7-64 64v32c0 17.7 14.3 32 32 32h65.9c6.3-47.4 34.9-87.3 75.2-109.4"
      />
    </Svg>
  );
}

// Tab Empleados — healthicons:health-worker-form  (fill 48×48)
export function HealthiconsHealthWorkerFormIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <G fill={color}>
        <Path d="M17 31v-2h2v2z" />
        <Path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M20 4a3 3 0 0 0-3 3h-4a3 3 0 0 0-3 3v31a3 3 0 0 0 3 3h22a3 3 0 0 0 3-3V10a3 3 0 0 0-3-3h-4a3 3 0 0 0-3-3zm-1 3a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-8a1 1 0 0 1-1-1zm-3 13a1 1 0 1 0 0 2h7a1 1 0 1 0 0-2zm-1-4a1 1 0 0 1 1-1h15.5a1 1 0 1 1 0 2H16a1 1 0 0 1-1-1m0 12a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1zm13 4a3 3 0 1 0 0-6a3 3 0 1 0 0 6m-6 4.5c0-2.116 3.997-3.182 6-3.182s6 1.066 6 3.182V39H22z"
        />
      </G>
    </Svg>
  );
}

// Agregar Cliente Al Contado — mingcute:user-add-2-line  (fill 24×24)
export function MingcuteUserAdd2LineIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M11 2a5 5 0 1 0 0 10a5 5 0 0 0 0-10M8 7a3 3 0 1 1 6 0a3 3 0 0 1-6 0M4 18.5c0-.18.09-.489.413-.899c.316-.4.804-.828 1.451-1.222C7.157 15.589 8.977 15 11 15q.563 0 1.105.059a1 1 0 1 0 .211-1.99A13 13 0 0 0 11 13c-2.395 0-4.575.694-6.178 1.672c-.8.488-1.484 1.064-1.978 1.69C2.358 16.976 2 17.713 2 18.5c0 .845.411 1.511 1.003 1.986c.56.45 1.299.748 2.084.956C6.665 21.859 8.771 22 11 22l.685-.005a1 1 0 1 0-.027-2L11 20c-2.19 0-4.083-.143-5.4-.492c-.663-.175-1.096-.382-1.345-.582C4.037 18.751 4 18.622 4 18.5M18 14a1 1 0 0 1 1 1v2h2a1 1 0 1 1 0 2h-2v2a1 1 0 1 1-2 0v-2h-2a1 1 0 1 1 0-2h2v-2a1 1 0 0 1 1-1"
      />
    </Svg>
  );
}

// Agregar Cliente A Crédito — fluent:credit-card-person-20-filled  (fill 20×20)
export function FluentCreditCardPerson20FilledIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Path
        fill={color}
        d="M2 6.75A2.75 2.75 0 0 1 4.75 4h10.5A2.75 2.75 0 0 1 18 6.75V8H2zM2 9h12.5a3 3 0 0 0-2.227 5.01A2.5 2.5 0 0 0 10.05 16h-5.3A2.75 2.75 0 0 1 2 13.25zm14.5 3a2 2 0 1 1-4 0a2 2 0 0 1 4 0m1.5 4.5c0 1.245-1 2.5-3.5 2.5S11 17.75 11 16.5a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5"
      />
    </Svg>
  );
}

// DNI Empleado — material-symbols:id-card  (fill 24×24)
export function MaterialSymbolsIdCardIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M14 13h5v-2h-5zm0-3h5V8h-5zm-9 6h8v-.55q0-1.125-1.1-1.787T9 13t-2.9.663T5 15.45zm5.413-4.587Q11 10.825 11 10t-.587-1.412T9 8t-1.412.588T7 10t.588 1.413T9 12t1.413-.587M4 20q-.825 0-1.412-.587T2 18V6q0-.825.588-1.412T4 4h16q.825 0 1.413.588T22 6v12q0 .825-.587 1.413T20 20z"
      />
    </Svg>
  );
}

// ─── Finanzas / Egresos ───────────────────────────────────────────────────────

// Total Generado — fluent:money-calculator-20-regular  (fill 20×20)
export function FluentMoneyCalculator20RegularIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Path
        fill={color}
        d="M9 6a2 2 0 1 0 0 4a2 2 0 0 0 0-4M8 8a1 1 0 1 1 2 0a1 1 0 0 1-2 0M2 4.5A1.5 1.5 0 0 1 3.5 3h11A1.5 1.5 0 0 1 16 4.5V8h-1V7h-1a2 2 0 0 1-2-2V4H6v1a2 2 0 0 1-2 2H3v2h1a2 2 0 0 1 2 2v1h5v1H3.5A1.5 1.5 0 0 1 2 11.5zM3.5 4a.5.5 0 0 0-.5.5V6h1a1 1 0 0 0 1-1V4zm11 0H13v1a1 1 0 0 0 1 1h1V4.5a.5.5 0 0 0-.5-.5m-11 8H5v-1a1 1 0 0 0-1-1H3v1.5a.5.5 0 0 0 .5.5M17 8V5.085A1.5 1.5 0 0 1 18 6.5V8zm-6 6v1H5.5a1.5 1.5 0 0 1-1.415-1zm2.5-5a1.5 1.5 0 0 0-1.5 1.5v7a1.5 1.5 0 0 0 1.5 1.5h4a1.5 1.5 0 0 0 1.5-1.5v-7A1.5 1.5 0 0 0 17.5 9zm0 4h1a.5.5 0 0 1 0 1h-1a.5.5 0 0 1 0-1m3 0h1a.5.5 0 0 1 0 1h-1a.5.5 0 0 1 0-1m-3 2h1a.5.5 0 0 1 0 1h-1a.5.5 0 0 1 0-1m3 0h1a.5.5 0 0 1 0 1h-1a.5.5 0 0 1 0-1m-3 2h1a.5.5 0 0 1 0 1h-1a.5.5 0 0 1 0-1m3 0h1a.5.5 0 0 1 0 1h-1a.5.5 0 0 1 0-1M13 10.5a.5.5 0 0 1 .5-.5h4a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-4a.5.5 0 0 1-.5-.5z"
      />
    </Svg>
  );
}

// Desglose por Producto — vaadin:stock  (fill 16×16)
export function VaadinStockIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Path
        fill={color}
        d="M12 6V0H4v6H0v7h16V6zm-5 6H1V7h2v1h2V7h2zM5 6V1h2v1h2V1h2v5zm10 6H9V7h2v1h2V7h2zM0 16h3v-1h10v1h3v-2H0z"
      />
    </Svg>
  );
}

// Ventas Incluidas — whh:cashregister  (fill 960×1024)
export function WhhCashregisterIcon({ size, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 960 1024">
      <Path
        fill={color}
        d="M896 1024H64q-27 0-45.5-19T0 960V832q0-27 18.5-45.5T64 768h832q26 0 45 18.5t19 45.5v128q0 26-19 45t-45 19M512 832h-64q-27 0-45.5 18.5t-18.5 45t18.5 45.5t45.5 19h64q26 0 45-19t19-45.5t-19-45t-45-18.5m384-128H64q-27 0-45.5-19T0 640V320q0-27 50.5-77.5T128 192V64q0-27 18.5-45.5T192 0h576q26 0 45 18.5T832 64v128q26 0 77 50.5t51 77.5v320q0 26-19 45t-45 19m-384-96q0 13 9.5 22.5T544 640h64q13 0 22.5-9.5T640 608v-64q0-13-9.5-22.5T608 512h-64q-13 0-22.5 9.5T512 544zm0-192q0 13 9.5 22.5T544 448h64q13 0 22.5-9.5T640 416v-64q0-13-9.5-22.5T608 320h-64q-13 0-22.5 9.5T512 352zM320 608q0 13 9.5 22.5T352 640h64q13 0 22.5-9.5T448 608v-64q0-13-9.5-22.5T416 512h-64q-13 0-22.5 9.5T320 544zm0-192q0 13 9.5 22.5T352 448h64q13 0 22.5-9.5T448 416v-64q0-13-9.5-22.5T416 320h-64q-13 0-22.5 9.5T320 352zM128 608q0 13 9.5 22.5T160 640h64q13 0 22.5-9.5T256 608v-64q0-13-9.5-22.5T224 512h-64q-13 0-22.5 9.5T128 544zm96-288h-64q-13 0-22.5 9.5T128 352v64q0 13 9.5 22.5T160 448h64q13 0 22.5-9.5T256 416v-64q0-13-9.5-22.5T224 320m480-160q0-13-9.5-22.5T672 128H288q-13 0-22.5 9.5T256 160v64q0 13 9.5 22.5T288 256h384q13 0 22.5-9.5T704 224zm128 192q0-13-9.5-22.5T800 320h-64q-13 0-22.5 9.5T704 352v64q0 13 9.5 22.5T736 448h64q13 0 22.5-9.5T832 416zm0 192q0-13-9.5-22.5T800 512h-64q-13 0-22.5 9.5T704 544v64q0 13 9.5 22.5T736 640h64q13 0 22.5-9.5T832 608z"
      />
    </Svg>
  );
}
