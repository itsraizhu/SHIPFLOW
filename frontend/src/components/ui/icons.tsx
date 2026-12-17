import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

function BaseIcon({ className = 'h-5 w-5 shrink-0', children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {children}
    </svg>
  );
}

export function OverviewIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="2.5" y="2.5" width="6" height="6" />
      <rect x="11.5" y="2.5" width="6" height="4" />
      <rect x="2.5" y="11.5" width="6" height="6" />
      <rect x="11.5" y="9.5" width="6" height="8" />
    </BaseIcon>
  );
}

export function ParcelIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3 6.2L10 2.5L17 6.2V13.8L10 17.5L3 13.8V6.2Z" />
      <path d="M3 6.2L10 10L17 6.2" />
      <path d="M10 10V17.5" />
    </BaseIcon>
  );
}

export function PlusParcelIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="2.5" y="3.5" width="15" height="13" />
      <path d="M10 7V13" />
      <path d="M7 10H13" />
    </BaseIcon>
  );
}

export function ImportSheetIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4 2.5H12.5L16 6V17.5H4V2.5Z" />
      <path d="M10 13.5V8" />
      <path d="M7.5 10.5L10 8L12.5 10.5" />
    </BaseIcon>
  );
}

export function RecipientBookIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="3.5" y="2.5" width="13" height="15" />
      <circle cx="10" cy="7.5" r="2.2" />
      <path d="M6.5 14C7.2 12 8.5 11.2 10 11.2C11.5 11.2 12.8 12 13.5 14" />
    </BaseIcon>
  );
}

export function SenderStoreIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M2.5 7.5L4 3H16L17.5 7.5H2.5Z" />
      <path d="M4 7.5V17H16V7.5" />
      <path d="M8 17V11.5H12V17" />
    </BaseIcon>
  );
}

export function CourierTruckIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M2.5 5H12V13.5H2.5V5Z" />
      <path d="M12 8H15.5L17.5 10.5V13.5H12V8Z" />
      <circle cx="6" cy="14.5" r="1.5" />
      <circle cx="14.5" cy="14.5" r="1.5" />
    </BaseIcon>
  );
}

export function PrinterLogIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M5.5 6.5V3H14.5V6.5" />
      <rect x="2.5" y="6.5" width="15" height="6.5" />
      <rect x="5.5" y="11" width="9" height="6" />
    </BaseIcon>
  );
}

export function ReportLedgerIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3 16.5H17" />
      <path d="M5.5 16.5V10.5" />
      <path d="M10 16.5V5.5" />
      <path d="M14.5 16.5V8.5" />
    </BaseIcon>
  );
}

export function SettingsSlidersIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3 5.5H17" />
      <path d="M3 10H17" />
      <path d="M3 14.5H17" />
      <circle cx="7" cy="5.5" r="1.6" fill="currentColor" />
      <circle cx="13" cy="10" r="1.6" fill="currentColor" />
      <circle cx="8.5" cy="14.5" r="1.6" fill="currentColor" />
    </BaseIcon>
  );
}

export function MenuIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M3 5.5H17" />
      <path d="M3 10H17" />
      <path d="M3 14.5H17" />
    </BaseIcon>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M4.5 4.5L15.5 15.5" />
      <path d="M15.5 4.5L4.5 15.5" />
    </BaseIcon>
  );
}

export function CollapseRailIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <rect x="2.5" y="3.5" width="15" height="13" />
      <path d="M7.5 3.5V16.5" />
    </BaseIcon>
  );
}

export function SunIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="10" cy="10" r="3.2" />
      <path d="M10 2.5V4.2M10 15.8V17.5M2.5 10H4.2M15.8 10H17.5M4.7 4.7L5.9 5.9M14.1 14.1L15.3 15.3M15.3 4.7L14.1 5.9M5.9 14.1L4.7 15.3" />
    </BaseIcon>
  );
}

export function MoonIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M15.8 12.6A6.5 6.5 0 0 1 7.4 4.2A6.5 6.5 0 1 0 15.8 12.6Z" />
    </BaseIcon>
  );
}

export function AlertCircleIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 6.2V10.8" />
      <circle cx="10" cy="13.8" r="0.6" fill="currentColor" />
    </BaseIcon>
  );
}

export function CheckCircleIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M6.8 10.2L9.1 12.5L13.5 7.8" />
    </BaseIcon>
  );
}

export function ShieldNoticeIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M10 2.5L16.5 5V10.2C16.5 13.8 13.8 16.4 10 17.5C6.2 16.4 3.5 13.8 3.5 10.2V5L10 2.5Z" />
      <path d="M10 6.8V10.8" />
      <circle cx="10" cy="13.4" r="0.6" fill="currentColor" />
    </BaseIcon>
  );
}

export function LogOutIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M8 3.5H3.5V16.5H8" />
      <path d="M12.5 6.8L16 10L12.5 13.2" />
      <path d="M15.8 10H7.5" />
    </BaseIcon>
  );
}
