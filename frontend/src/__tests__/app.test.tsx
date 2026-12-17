import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { I18nProvider } from '@/features/i18n/I18nContext';
import { LOCALE_STORAGE_KEY } from '@/features/i18n/translations';
import { ThemeProvider } from '@/features/theme/ThemeContext';
import { AuthProvider } from '@/features/auth/AuthContext';
import { AppRoutes } from '@/App';
import { AUTH_TOKEN_STORAGE_KEY } from '@/lib/api-client';

function renderApp(initialEntries: string[] = ['/'], providedQueryClient?: QueryClient) {
  const queryClient =
    providedQueryClient ??
    new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

  return render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <ThemeProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={initialEntries}>
              <AppRoutes />
            </MemoryRouter>
          </AuthProvider>
        </ThemeProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const mockUser = {
  id: 1,
  name: 'Warehouse Admin',
  email: 'operator@shipflow.local',
  created_at: '2026-12-13T00:00:00Z',
  updated_at: '2026-12-13T00:00:00Z',
};

describe('SHIPFLOW Frontend (Phase 1 & Phase 2)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated visitors from protected overview to /login', async () => {
    renderApp(['/']);
    expect(await screen.findByRole('heading', { name: /sign in to shipflow/i })).toBeInTheDocument();
  });

  it('shows accessible validation errors when submitting empty login form', async () => {
    const user = userEvent.setup();
    renderApp(['/login']);

    await user.click(screen.getByRole('button', { name: /sign in to workspace/i }));

    expect(await screen.findByText(/enter your operator email address/i)).toBeInTheDocument();
    expect(screen.getByText(/enter your password/i)).toBeInTheDocument();
  });

  it('renders authenticated dashboard shell with live summary counts, toggles sidebar collapse, switches theme, and logs out', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'test-sanctum-token');

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) {
        return jsonResponse({ data: { user: mockUser } });
      }
      if (url.endsWith('/settings')) {
        return jsonResponse({
          data: { settings: { default_paper_size: '100x150mm', theme: 'light' } },
        });
      }
      if (url.endsWith('/shipments/summary')) {
        return jsonResponse({
          data: {
            counts: {
              total: 0,
              draft: 0,
              ready_to_print: 0,
              printed: 0,
              packed: 0,
              shipped: 0,
              cancelled: 0,
            },
            directory: {
              senders_count: 1,
              has_default_sender: true,
              recipients_count: 2,
              active_couriers_count: 2,
            },
            recent_shipments: [],
          },
        });
      }
      if (url.includes('/reports/summary')) {
        return jsonResponse({
          data: {
            totals: {
              total: 0,
              issued: 0,
              draft: 0,
              ready_to_print: 0,
              printed: 0,
              packed: 0,
              shipped: 0,
              cancelled: 0,
              active_weight_kg: 0,
              all_weight_kg: 0,
              recorded_shipping_cost: 0,
              cost_notice:
                'Shipping cost totals are calculated from user-entered shipment records only, not live courier pricing.',
              print_requests_count: 0,
              printed_copies_count: 0,
            },
            by_date: [],
            by_courier: [],
            recent_activity: {
              events: [],
              print_logs: [],
            },
          },
        });
      }
      if (url.endsWith('/health')) {
        return jsonResponse({ status: 'ok', service: 'shipflow-api', version: 'v1' });
      }
      if (url.endsWith('/auth/logout')) {
        return jsonResponse({ message: 'Signed out.' });
      }
      return jsonResponse({ message: 'Not found' }, 404);
    });

    renderApp(['/']);

    expect(await screen.findByRole('heading', { name: /workspace overview/i })).toBeInTheDocument();
    expect(screen.getByText(/internal shipflow label boundary/i)).toBeInTheDocument();
    expect(await screen.findByText(/connected \(v1\)/i)).toBeInTheDocument();

    const collapseBtn = screen.getByRole('button', { name: /collapse sidebar/i });
    expect(collapseBtn).toHaveAttribute('aria-expanded', 'true');
    await user.click(collapseBtn);
    expect(screen.getByRole('button', { name: /expand sidebar/i })).toHaveAttribute(
      'aria-expanded',
      'false',
    );

    const themeBtn = screen.getByRole('button', { name: /switch to dark theme/i });
    await user.click(themeBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    await user.click(screen.getByRole('button', { name: /sign out/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /sign in to shipflow/i })).toBeInTheDocument();
    });
    expect(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull();
    expect(fetchMock).toHaveBeenCalled();
  });

  it('renders shipments list with issued tracking numbers and validates cancel reason on detail page', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'test-sanctum-token');

    const sampleShipment = {
      id: 42,
      sender_id: 1,
      recipient_id: 2,
      courier_id: 3,
      courier_service_id: 4,
      tracking_number: 'SF-20261214-00001',
      sender_snapshot: {
        id: 1,
        name: 'Bandung Hub',
        phone: '081234567890',
        address: 'Jl. Braga No. 10',
        province: 'Jawa Barat',
        city: 'Kota Bandung',
        district: 'Sumur Bandung',
        postal_code: '40111',
      },
      recipient_snapshot: {
        id: 2,
        name: 'Rina Kartika',
        phone: '081355500201',
        address: 'Jl. Diponegoro No. 18',
        province: 'DKI Jakarta',
        city: 'Jakarta Pusat',
        district: 'Menteng',
        postal_code: '10310',
      },
      service_snapshot: {
        courier_id: 3,
        courier_name: 'Internal Dispatch',
        courier_code: 'INT',
        service_id: 4,
        service_name: 'Standard Delivery',
        service_code: 'STD',
      },
      weight: 1.5,
      package_type: 'box',
      dimensions: null,
      shipping_cost: 25000,
      status: 'ready_to_print',
      issued_at: '2026-12-14T08:00:00Z',
      cancelled_at: null,
      cancellation_reason: null,
      notes: null,
      items: [{ id: 1, item_name: 'Ceramic Set', quantity: 2 }],
      events: [
        {
          id: 1,
          from_status: 'draft',
          to_status: 'ready_to_print',
          description: 'Issued internal tracking number SF-20261214-00001.',
          created_at: '2026-12-14T08:00:00Z',
        },
      ],
      created_at: '2026-12-14T08:00:00Z',
      updated_at: '2026-12-14T08:00:00Z',
    };

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) return jsonResponse({ data: { user: mockUser } });
      if (url.includes('/couriers')) return jsonResponse({ data: [] });
      if (url.includes('/shipments/42')) return jsonResponse({ data: sampleShipment });
      if (url.includes('/shipments')) {
        return jsonResponse({
          data: [sampleShipment],
          meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
        });
      }
      return jsonResponse({ message: 'Not found' }, 404);
    });

    renderApp(['/shipments']);

    expect(await screen.findByText('SF-20261214-00001')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /view details/i }));

    expect(await screen.findByRole('heading', { name: 'SF-20261214-00001' })).toBeInTheDocument();
    expect(screen.getByText('Bandung Hub')).toBeInTheDocument();
    expect(screen.getByText('Rina Kartika')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /cancel shipment/i }));
    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));
    expect(
      await screen.findByText(/enter a cancellation reason of at least 3 characters/i),
    ).toBeInTheDocument();
  });

  it('renders label preview with INTERNAL SHIPFLOW LABEL notice, barcode/QR images, and honest print dialog notice', async () => {
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'test-sanctum-token');

    const tinyPng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) return jsonResponse({ data: { user: mockUser } });
      if (url.endsWith('/settings')) {
        return jsonResponse({ data: { settings: { default_paper_size: '100x150mm', theme: 'light' } } });
      }
      if (url.includes('/shipments/42/label')) {
        return jsonResponse({
          data: {
            shipment_id: 42,
            tracking_number: 'SF-20261214-00001',
            paper_size: '100x150mm',
            notice: 'INTERNAL SHIPFLOW LABEL - NOT AN OFFICIAL COURIER WAYBILL',
            qr_payload: 'http://localhost:5173/shipments/42?ref=SF-20261214-00001',
            barcode_png_data_uri: tinyPng,
            qr_png_data_uri: tinyPng,
            label_data: {
              courier_name: 'Internal Dispatch',
              courier_code: 'INT',
              service_name: 'Standard Delivery',
              service_code: 'STD',
              issue_date: '2026-12-14',
              weight_label: '1.50 kg',
              package_type: 'Box',
              dimensions_label: '20 x 15 x 10 cm',
              sender: {
                name: 'Bandung Hub',
                phone: '081234567890',
                address: 'Jl. Braga No. 10',
                region_line: 'Sumur Bandung, Kota Bandung, Jawa Barat',
                postal_code: '40111',
              },
              recipient: {
                name: 'Rina Kartika',
                phone: '081355500201',
                address: 'Jl. Diponegoro No. 18',
                region_line: 'Menteng, Jakarta Pusat',
                province: 'DKI Jakarta',
                postal_code: '10310',
              },
              items_summary: ['Ceramic Set (x2)'],
              remaining_items_count: 0,
              notes: 'Fragile',
            },
            html_preview: '<!doctype html><html><body>Label</body></html>',
          },
        });
      }
      if (url.includes('/shipments/42')) {
        return jsonResponse({
          data: {
            id: 42,
            tracking_number: 'SF-20261214-00001',
            status: 'ready_to_print',
          },
        });
      }
      if (url.includes('/print-logs')) {
        return jsonResponse({
          data: [
            {
              id: 7,
              shipment_id: 42,
              tracking_number: 'SF-20261214-00001',
              recipient_name: 'Rina Kartika',
              shipment_status: 'ready_to_print',
              copies: 1,
              paper_size: '100x150mm',
              print_method: 'browser_print_dialog',
              result: 'print_dialog_requested',
              created_at: '2026-12-14T08:15:00Z',
            },
          ],
          meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
        });
      }
      return jsonResponse({ message: 'Not found' }, 404);
    });

    renderApp(['/shipments/42/label']);

    expect(await screen.findByText('INTERNAL SHIPFLOW LABEL')).toBeInTheDocument();
    const barcodeImg = screen.getByAltText(/code 128 barcode for internal tracking number sf-20261214-00001/i);
    expect(barcodeImg).toHaveAttribute('width', '320');
    expect(barcodeImg).toHaveAttribute('height', '68');
    const qrImg = screen.getByAltText(/qr code encoding internal shipment reference for sf-20261214-00001/i);
    expect(qrImg).toHaveAttribute('width', '96');
    expect(qrImg).toHaveAttribute('height', '96');
    expect(await screen.findByText(/print dialog requested/i)).toBeInTheDocument();
  });

  it('renders reports page with user-entered cost disclaimer, breakdowns, and CSV/PDF export actions', async () => {
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'test-sanctum-token');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) return jsonResponse({ data: { user: mockUser } });
      if (url.includes('/couriers')) {
        return jsonResponse({
          data: [
            {
              id: 3,
              name: 'Internal Dispatch',
              code: 'INT',
              is_active: true,
              services: [],
            },
          ],
        });
      }
      if (url.includes('/reports/summary')) {
        return jsonResponse({
          data: {
            totals: {
              total: 2,
              issued: 2,
              draft: 0,
              ready_to_print: 1,
              printed: 1,
              packed: 0,
              shipped: 0,
              cancelled: 0,
              active_weight_kg: 3.75,
              all_weight_kg: 3.75,
              recorded_shipping_cost: 42000,
              cost_notice:
                'Shipping cost totals are calculated from user-entered shipment records only, not live courier pricing.',
              print_requests_count: 1,
              printed_copies_count: 1,
            },
            by_date: [
              {
                date: '2026-12-14',
                shipments_count: 2,
                issued_count: 2,
                total_weight_kg: 3.75,
                recorded_shipping_cost: 42000,
              },
            ],
            by_courier: [
              {
                courier_id: 3,
                courier_name: 'Internal Dispatch',
                courier_code: 'INT',
                shipments_count: 2,
                share_percent: 100,
                total_weight_kg: 3.75,
                recorded_shipping_cost: 42000,
              },
            ],
            recent_activity: {
              events: [],
              print_logs: [],
            },
          },
        });
      }
      if (url.includes('/reports/shipments')) {
        return jsonResponse({
          data: [
            {
              id: 42,
              sender_id: 1,
              recipient_id: 2,
              courier_id: 3,
              courier_service_id: 4,
              tracking_number: 'SF-20261214-00001',
              sender_snapshot: {
                id: 1,
                name: 'Bandung Hub',
                phone: '081234567890',
                address: 'Jl. Braga No. 10',
                province: 'Jawa Barat',
                city: 'Kota Bandung',
                district: 'Sumur Bandung',
                postal_code: '40111',
              },
              recipient_snapshot: {
                id: 2,
                name: 'Rina Kartika',
                phone: '081355500201',
                address: 'Jl. Diponegoro No. 18',
                province: 'DKI Jakarta',
                city: 'Jakarta Pusat',
                district: 'Menteng',
                postal_code: '10310',
              },
              service_snapshot: {
                courier_id: 3,
                courier_name: 'Internal Dispatch',
                courier_code: 'INT',
                service_id: 4,
                service_name: 'Standard Delivery',
                service_code: 'STD',
              },
              weight: 1.5,
              package_type: 'box',
              dimensions: null,
              shipping_cost: 25000,
              status: 'printed',
              issued_at: '2026-12-14T08:00:00Z',
              cancelled_at: null,
              cancellation_reason: null,
              notes: null,
              items: [{ id: 1, item_name: 'Ceramic Set', quantity: 2 }],
              events: [],
              created_at: '2026-12-14T08:00:00Z',
              updated_at: '2026-12-14T08:00:00Z',
            },
          ],
          meta: { current_page: 1, last_page: 1, per_page: 20, total: 1 },
        });
      }
      return jsonResponse({ message: 'Not found' }, 404);
    });

    renderApp(['/reports']);

    expect(await screen.findByRole('heading', { name: /shipment reports/i })).toBeInTheDocument();
    expect(
      await screen.findByText(/how many shipments were recorded each day\?/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/which configured couriers carry the parcel volume\?/i)).toBeInTheDocument();
    expect(screen.getByText(/recorded values only, not live courier quotes/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /export csv/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /export pdf/i })).toBeInTheDocument();
    expect(await screen.findByText('SF-20261214-00001')).toBeInTheDocument();
  });

  it('contains zero em-dash characters in frontend source files (R-02)', () => {
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const srcRoot = path.resolve(currentDir, '..');
    const offenders: string[] = [];

    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(fullPath);
        } else if (/\.(ts|tsx|css|html)$/.test(entry.name)) {
          const content = fs.readFileSync(fullPath, 'utf8');
          if (content.includes('\u2014')) {
            offenders.push(fullPath);
          }
        }
      }
    };

    walk(srcRoot);
    expect(offenders).toEqual([]);
  });

  it('switches language between English and Bahasa Indonesia on login and dashboard and persists to localStorage', async () => {
    const user = userEvent.setup();
    renderApp(['/login']);

    expect(await screen.findByRole('heading', { name: /sign in to shipflow/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'ID' }));

    expect(await screen.findByRole('heading', { name: /masuk ke shipflow/i })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('id');
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('id');

    await user.click(screen.getByRole('button', { name: /masuk ke ruang kerja/i }));
    expect(await screen.findByText(/masukkan alamat email operator anda/i)).toBeInTheDocument();
  });

  it('clears all TanStack Query tenant caches on logout (B1)', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'test-sanctum-token');

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    queryClient.setQueryData(['shipments', { page: 1 }], { data: [{ id: 999 }] });
    queryClient.setQueryData(['senders'], [{ id: 1, name: 'Private Store' }]);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) return jsonResponse({ data: { user: mockUser } });
      if (url.endsWith('/settings')) {
        return jsonResponse({
          data: { settings: { default_paper_size: '100x150mm', theme: 'light', locale: 'en' } },
        });
      }
      if (url.endsWith('/shipments/summary')) {
        return jsonResponse({
          data: {
            counts: {
              total: 0,
              draft: 0,
              ready_to_print: 0,
              printed: 0,
              packed: 0,
              shipped: 0,
              cancelled: 0,
            },
            directory: {
              senders_count: 0,
              has_default_sender: false,
              recipients_count: 0,
              active_couriers_count: 0,
            },
            recent_shipments: [],
          },
        });
      }
      if (url.includes('/reports/summary')) {
        return jsonResponse({
          data: {
            totals: {
              total: 0,
              issued: 0,
              draft: 0,
              ready_to_print: 0,
              printed: 0,
              packed: 0,
              shipped: 0,
              cancelled: 0,
              active_weight_kg: 0,
              all_weight_kg: 0,
              recorded_shipping_cost: 0,
              cost_notice: 'User-entered',
              print_requests_count: 0,
              printed_copies_count: 0,
            },
            by_date: [],
            by_courier: [],
            recent_activity: { events: [], print_logs: [] },
          },
        });
      }
      if (url.endsWith('/health')) {
        return jsonResponse({ status: 'ok', service: 'shipflow-api', version: 'v1' });
      }
      if (url.endsWith('/auth/logout')) {
        return jsonResponse({ message: 'Signed out.' });
      }
      return jsonResponse({ message: 'Not found' }, 404);
    });

    renderApp(['/'], queryClient);
    expect(await screen.findByRole('heading', { name: /workspace overview/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /sign out/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /sign in to shipflow/i })).toBeInTheDocument();
    });

    expect(queryClient.getQueryData(['shipments', { page: 1 }])).toBeUndefined();
    expect(queryClient.getQueryData(['senders'])).toBeUndefined();
  });

  it('requires confirmation dialog before deleting a sender profile (B8)', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'test-sanctum-token');

    let deleteCalled = false;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) return jsonResponse({ data: { user: mockUser } });
      if (url.endsWith('/settings')) {
        return jsonResponse({
          data: { settings: { default_paper_size: '100x150mm', theme: 'light', locale: 'en' } },
        });
      }
      if (url.endsWith('/senders') && (!init?.method || init.method === 'GET')) {
        return jsonResponse({
          data: [
            {
              id: 5,
              name: 'Main Warehouse',
              phone: '081234567890',
              address: 'Jl. Braga No. 10',
              province: 'Jawa Barat',
              city: 'Kota Bandung',
              district: 'Sumur Bandung',
              subdistrict: null,
              postal_code: '40111',
              is_default: true,
              created_at: '2026-12-14T00:00:00Z',
              updated_at: '2026-12-14T00:00:00Z',
            },
          ],
        });
      }
      if (url.endsWith('/senders/5') && init?.method === 'DELETE') {
        deleteCalled = true;
        return jsonResponse({ message: 'Sender profile deleted.' });
      }
      return jsonResponse({ message: 'Not found' }, 404);
    });

    renderApp(['/senders']);
    expect(await screen.findByText('Main Warehouse')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^delete$/i }));
    expect(deleteCalled).toBe(false);
    expect(await screen.findByRole('heading', { name: /delete sender profile\?/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /yes, delete/i }));
    await waitFor(() => {
      expect(deleteCalled).toBe(true);
    });
  });
});
