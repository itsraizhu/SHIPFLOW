import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createCourierRequest,
  createCourierServiceRequest,
  deleteCourierRequest,
  deleteCourierServiceRequest,
  fetchCouriersRequest,
  updateCourierRequest,
  updateCourierServiceRequest,
  type Courier,
  type CourierServiceItem,
} from '@/features/couriers/couriers-api';
import { useI18n } from '@/features/i18n/I18nContext';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/form-field';
import { Alert } from '@/components/ui/alert';
import { Dialog } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/data-state';
import { ApiError } from '@/lib/api-client';

interface CourierFormValues {
  name: string;
  code: string;
  is_active: boolean;
}

interface ServiceFormValues {
  name: string;
  code: string;
  is_active: boolean;
}

export function CouriersPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(
    null,
  );
  const [courierDialogOpen, setCourierDialogOpen] = useState(false);
  const [editingCourier, setEditingCourier] = useState<Courier | null>(null);
  const [deletingCourier, setDeletingCourier] = useState<Courier | null>(null);
  const [courierFormError, setCourierFormError] = useState<string | null>(null);

  const [serviceDialogOpen, setServiceDialogOpen] = useState(false);
  const [serviceTargetCourier, setServiceTargetCourier] = useState<Courier | null>(null);
  const [editingService, setEditingService] = useState<CourierServiceItem | null>(null);
  const [deletingService, setDeletingService] = useState<{
    courier: Courier;
    service: CourierServiceItem;
  } | null>(null);
  const [serviceFormError, setServiceFormError] = useState<string | null>(null);

  const courierSchema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(2, t.couriers.validation.courierNameMin).max(120),
        code: z
          .string()
          .trim()
          .min(2, t.couriers.validation.courierCodeMin)
          .max(30)
          .regex(/^[A-Za-z0-9_-]+$/, t.couriers.validation.codeRegex),
        is_active: z.boolean(),
      }),
    [t],
  );

  const serviceSchema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(2, t.couriers.validation.serviceNameMin).max(120),
        code: z
          .string()
          .trim()
          .min(2, t.couriers.validation.serviceCodeMin)
          .max(30)
          .regex(/^[A-Za-z0-9_-]+$/, t.couriers.validation.codeRegex),
        is_active: z.boolean(),
      }),
    [t],
  );

  const couriersQuery = useQuery({
    queryKey: ['couriers'],
    queryFn: async () => (await fetchCouriersRequest(false)).data,
  });

  const courierForm = useForm<CourierFormValues>({
    resolver: zodResolver(courierSchema),
    defaultValues: { name: '', code: '', is_active: true },
  });

  const serviceForm = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceSchema),
    defaultValues: { name: '', code: '', is_active: true },
  });

  const openCreateCourier = () => {
    setEditingCourier(null);
    setCourierFormError(null);
    courierForm.reset({ name: '', code: '', is_active: true });
    setCourierDialogOpen(true);
  };

  const openEditCourier = (courier: Courier) => {
    setEditingCourier(courier);
    setCourierFormError(null);
    courierForm.reset({
      name: courier.name,
      code: courier.code,
      is_active: courier.is_active,
    });
    setCourierDialogOpen(true);
  };

  const openCreateService = (courier: Courier) => {
    setServiceTargetCourier(courier);
    setEditingService(null);
    setServiceFormError(null);
    serviceForm.reset({ name: '', code: '', is_active: true });
    setServiceDialogOpen(true);
  };

  const openEditService = (courier: Courier, service: CourierServiceItem) => {
    setServiceTargetCourier(courier);
    setEditingService(service);
    setServiceFormError(null);
    serviceForm.reset({
      name: service.name,
      code: service.code,
      is_active: service.is_active,
    });
    setServiceDialogOpen(true);
  };

  const saveCourierMutation = useMutation({
    mutationFn: (values: CourierFormValues) =>
      editingCourier
        ? updateCourierRequest(editingCourier.id, values)
        : createCourierRequest(values),
    onSuccess: (response) => {
      void queryClient.invalidateQueries({ queryKey: ['couriers'], refetchType: 'all' });
      void queryClient.invalidateQueries({ queryKey: ['shipments', 'summary'] });
      setCourierDialogOpen(false);
      setFeedback({ tone: 'success', message: response.message });
    },
    onError: (error) => {
      setCourierFormError(error instanceof ApiError ? error.message : t.couriers.saveCourierError);
    },
  });

  const deleteCourierMutation = useMutation({
    mutationFn: (id: number) => deleteCourierRequest(id),
    onSuccess: (response) => {
      void queryClient.invalidateQueries({ queryKey: ['couriers'] });
      void queryClient.invalidateQueries({ queryKey: ['shipments', 'summary'] });
      setDeletingCourier(null);
      setFeedback({ tone: 'success', message: response.message });
    },
    onError: (error) => {
      setDeletingCourier(null);
      setFeedback({
        tone: 'error',
        message: error instanceof ApiError ? error.message : t.couriers.deleteCourierError,
      });
    },
  });

  const saveServiceMutation = useMutation({
    mutationFn: (values: ServiceFormValues) => {
      if (!serviceTargetCourier) {
        throw new Error('No courier selected.');
      }
      return editingService
        ? updateCourierServiceRequest(serviceTargetCourier.id, editingService.id, values)
        : createCourierServiceRequest(serviceTargetCourier.id, values);
    },
    onSuccess: (response) => {
      void queryClient.invalidateQueries({ queryKey: ['couriers'] });
      setServiceDialogOpen(false);
      setFeedback({ tone: 'success', message: response.message });
    },
    onError: (error) => {
      setServiceFormError(error instanceof ApiError ? error.message : t.couriers.saveServiceError);
    },
  });

  const deleteServiceMutation = useMutation({
    mutationFn: ({ courierId, serviceId }: { courierId: number; serviceId: number }) =>
      deleteCourierServiceRequest(courierId, serviceId),
    onSuccess: (response) => {
      void queryClient.invalidateQueries({ queryKey: ['couriers'] });
      setDeletingService(null);
      setFeedback({ tone: 'success', message: response.message });
    },
    onError: (error) => {
      setDeletingService(null);
      setFeedback({
        tone: 'error',
        message: error instanceof ApiError ? error.message : t.couriers.deleteServiceError,
      });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.couriers.title}
        description={t.couriers.description}
        actions={<Button onClick={openCreateCourier}>{t.couriers.addCourier}</Button>}
      />

      <Alert tone="info" title={t.couriers.infoTitle}>
        {t.couriers.infoBody}
      </Alert>

      {feedback ? (
        <Alert
          tone={feedback.tone}
          title={feedback.tone === 'success' ? t.common.updated : t.common.actionBlocked}
        >
          {feedback.message}
        </Alert>
      ) : null}

      {couriersQuery.isPending ? (
        <LoadingState title={t.couriers.loadingTitle} description={t.couriers.loadingDesc} />
      ) : couriersQuery.isError ? (
        <ErrorState
          title={t.couriers.errorTitle}
          description={
            couriersQuery.error instanceof ApiError
              ? couriersQuery.error.message
              : t.couriers.errorFallback
          }
          onRetry={() => void couriersQuery.refetch()}
        />
      ) : couriersQuery.data.length === 0 ? (
        <EmptyState
          title={t.couriers.emptyTitle}
          description={t.couriers.emptyDesc}
          action={<Button onClick={openCreateCourier}>{t.couriers.addCourier}</Button>}
        />
      ) : (
        <div className="space-y-4">
          {couriersQuery.data.map((courier) => (
            <Card key={courier.id}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <CardTitle>{courier.name}</CardTitle>
                    <Badge tone="neutral" className="font-mono">
                      {courier.code}
                    </Badge>
                    <Badge tone={courier.is_active ? 'success' : 'neutral'}>
                      {courier.is_active ? t.common.active : t.common.inactive}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => openCreateService(courier)}>
                      {t.couriers.addService}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => openEditCourier(courier)}>
                      {t.couriers.editCourier}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={deleteCourierMutation.isPending}
                      onClick={() => setDeletingCourier(courier)}
                      className="text-[#b42318] dark:text-[#fca5a5]"
                    >
                      {t.common.delete}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {courier.services.length === 0 ? (
                  <p className="text-sm text-[var(--text-secondary)]">{t.couriers.noServices}</p>
                ) : (
                  <ul className="divide-y divide-[var(--border-subtle)] rounded-md border border-[var(--border-subtle)]">
                    {courier.services.map((service) => (
                      <li
                        key={service.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-[var(--text-primary)]">
                            {service.name}
                          </span>
                          <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-xs text-[var(--text-secondary)]">
                            {service.code}
                          </span>
                          <Badge tone={service.is_active ? 'teal' : 'neutral'}>
                            {service.is_active ? t.common.active : t.common.inactive}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditService(courier, service)}
                          >
                            {t.common.edit}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={deleteServiceMutation.isPending}
                            onClick={() => setDeletingService({ courier, service })}
                            className="text-[#b42318] dark:text-[#fca5a5]"
                          >
                            {t.common.delete}
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
              <CardFooter>
                <span className="text-xs text-[var(--text-secondary)]">
                  {courier.services.length}{' '}
                  {courier.services.length === 1
                    ? t.couriers.configuredServiceSingular
                    : t.couriers.configuredServicePlural}
                </span>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={courierDialogOpen}
        onClose={() => setCourierDialogOpen(false)}
        title={editingCourier ? t.couriers.editCourierTitle : t.couriers.addCourierTitle}
        description={t.couriers.courierDialogDesc}
      >
        <form
          onSubmit={courierForm.handleSubmit((values) => saveCourierMutation.mutate(values))}
          noValidate
          className="space-y-4"
        >
          {courierFormError ? (
            <Alert tone="error" title={t.couriers.courierFormErrorTitle}>
              {courierFormError}
            </Alert>
          ) : null}

          <FormField
            id="courier-name"
            label={t.couriers.courierNameLabel}
            required
            error={courierForm.formState.errors.name?.message}
          >
            <Input
              id="courier-name"
              placeholder="Internal Dispatch"
              aria-invalid={Boolean(courierForm.formState.errors.name)}
              {...courierForm.register('name')}
            />
          </FormField>

          <FormField
            id="courier-code"
            label={t.couriers.shortCodeLabel}
            required
            hint={t.couriers.shortCodeHint}
            error={courierForm.formState.errors.code?.message}
          >
            <Input
              id="courier-code"
              placeholder="INT"
              className="font-mono uppercase"
              aria-invalid={Boolean(courierForm.formState.errors.code)}
              {...courierForm.register('code')}
            />
          </FormField>

          <label
            htmlFor="courier-active"
            className="flex min-h-11 items-center gap-2.5 text-sm font-medium text-[var(--text-primary)]"
          >
            <input
              id="courier-active"
              type="checkbox"
              className="h-4 w-4 rounded border-[var(--border-control)] accent-[var(--accent-primary)]"
              {...courierForm.register('is_active')}
            />
            <span>{t.couriers.activeForNew}</span>
          </label>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCourierDialogOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" isLoading={saveCourierMutation.isPending}>
              {saveCourierMutation.isPending ? t.common.saving : t.couriers.saveCourier}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={serviceDialogOpen}
        onClose={() => setServiceDialogOpen(false)}
        title={
          editingService
            ? `${t.couriers.editServicePrefix} ${serviceTargetCourier?.name ?? ''}`
            : `${t.couriers.addServicePrefix} ${serviceTargetCourier?.name ?? ''}`
        }
      >
        <form
          onSubmit={serviceForm.handleSubmit((values) => saveServiceMutation.mutate(values))}
          noValidate
          className="space-y-4"
        >
          {serviceFormError ? (
            <Alert tone="error" title={t.couriers.serviceFormErrorTitle}>
              {serviceFormError}
            </Alert>
          ) : null}

          <FormField
            id="service-name"
            label={t.couriers.serviceNameLabel}
            required
            error={serviceForm.formState.errors.name?.message}
          >
            <Input
              id="service-name"
              placeholder="Standard Delivery"
              aria-invalid={Boolean(serviceForm.formState.errors.name)}
              {...serviceForm.register('name')}
            />
          </FormField>

          <FormField
            id="service-code"
            label={t.couriers.serviceCodeLabel}
            required
            hint={t.couriers.serviceCodeHint}
            error={serviceForm.formState.errors.code?.message}
          >
            <Input
              id="service-code"
              placeholder="STD"
              className="font-mono uppercase"
              aria-invalid={Boolean(serviceForm.formState.errors.code)}
              {...serviceForm.register('code')}
            />
          </FormField>

          <label
            htmlFor="service-active"
            className="flex min-h-11 items-center gap-2.5 text-sm font-medium text-[var(--text-primary)]"
          >
            <input
              id="service-active"
              type="checkbox"
              className="h-4 w-4 rounded border-[var(--border-control)] accent-[var(--accent-primary)]"
              {...serviceForm.register('is_active')}
            />
            <span>{t.couriers.activeForNew}</span>
          </label>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setServiceDialogOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" isLoading={saveServiceMutation.isPending}>
              {saveServiceMutation.isPending ? t.common.saving : t.couriers.saveService}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingCourier)}
        onClose={() => setDeletingCourier(null)}
        title={t.couriers.deleteCourierConfirmTitle}
        description={
          deletingCourier
            ? `${deletingCourier.name} (${deletingCourier.code}): ${t.couriers.deleteCourierConfirmDesc}`
            : t.couriers.deleteCourierConfirmDesc
        }
        isLoading={deleteCourierMutation.isPending}
        onConfirm={() => {
          if (deletingCourier) {
            deleteCourierMutation.mutate(deletingCourier.id);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingService)}
        onClose={() => setDeletingService(null)}
        title={t.couriers.deleteServiceConfirmTitle}
        description={
          deletingService
            ? `${deletingService.service.name} (${deletingService.service.code}): ${t.couriers.deleteServiceConfirmDesc}`
            : t.couriers.deleteServiceConfirmDesc
        }
        isLoading={deleteServiceMutation.isPending}
        onConfirm={() => {
          if (deletingService) {
            deleteServiceMutation.mutate({
              courierId: deletingService.courier.id,
              serviceId: deletingService.service.id,
            });
          }
        }}
      />
    </div>
  );
}
