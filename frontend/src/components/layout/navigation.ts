import type { ComponentType, SVGProps } from 'react';
import type { TranslationTree } from '@/features/i18n/translations';
import {
  CourierTruckIcon,
  ImportSheetIcon,
  OverviewIcon,
  ParcelIcon,
  PlusParcelIcon,
  PrinterLogIcon,
  RecipientBookIcon,
  ReportLedgerIcon,
  SenderStoreIcon,
  SettingsSlidersIcon,
} from '@/components/ui/icons';

export interface NavItem {
  label: string;
  to: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  phaseBadge?: string;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export function getNavGroups(t: TranslationTree): NavGroup[] {
  return [
    {
      title: t.nav.operations,
      items: [
        { label: t.nav.overview, to: '/', icon: OverviewIcon },
        { label: t.nav.shipments, to: '/shipments', icon: ParcelIcon },
        { label: t.nav.createShipment, to: '/shipments/new', icon: PlusParcelIcon },
        {
          label: t.nav.bulkImport,
          to: '/imports',
          icon: ImportSheetIcon,
          phaseBadge: t.nav.phase4Badge,
        },
      ],
    },
    {
      title: t.nav.directorySetup,
      items: [
        { label: t.nav.recipients, to: '/recipients', icon: RecipientBookIcon },
        { label: t.nav.senders, to: '/senders', icon: SenderStoreIcon },
        { label: t.nav.couriers, to: '/couriers', icon: CourierTruckIcon },
      ],
    },
    {
      title: t.nav.auditSystem,
      items: [
        { label: t.nav.printHistory, to: '/print-logs', icon: PrinterLogIcon },
        { label: t.nav.reports, to: '/reports', icon: ReportLedgerIcon },
        { label: t.nav.settings, to: '/settings', icon: SettingsSlidersIcon },
      ],
    },
  ];
}
