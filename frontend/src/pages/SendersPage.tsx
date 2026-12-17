import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createSenderRequest,
  deleteSenderRequest,
  fetchSendersRequest,
  updateSenderRequest,
  type Sender,
} from '@/features/senders/senders-api';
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

interface SenderFormValues {
  name: string;
  phone: string;
  address: string;
  province: string;
  city: string;
  district: string;
  subdistrict?: string;
  postal_code: string;
  is_default: boolean;
}

const emptyDefaults: SenderFormValues = {
  name: '',
  phone: '',
  address: '',
  province: '',
  city: '',
  district: '',
  subdistrict: '',
  postal_code: '',
  is_default: false,
};

export function SendersPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSender, setEditingSender] = useState<Sender | null>(null);
  const [deletingSender, setDeletingSender] = useState<Sender | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(
    null,
  );
  const [formError, setFormError] = useState<string | null>(null);

  const senderSchema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(2, t.senders.validation.nameMin).max(160),
        phone: z.string().trim().min(6, t.senders.validation.phoneMin).max(40),
        address: z.string().trim().min(5, t.senders.validation.addressMin).max(1000),
        province: z.string().trim().min(2, t.shipmentForm.validation.province).max(120),
        city: z.string().trim().min(2, t.shipmentForm.validation.city).max(120),
        district: z.string().trim().min(2, t.shipmentForm.validation.district).max(120),
        subdistrict: z.string().trim().max(120).optional(),
        postal_code: z.string().trim().min(4, t.shipmentForm.validation.postalCode).max(20),
        is_default: z.boolean(),
      }),
    [t],
  );

  const sendersQuery = useQuery({
    queryKey: ['senders'],
    queryFn: async () => (await fetchSendersRequest()).data,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SenderFormValues>({
    resolver: zodResolver(senderSchema),
    defaultValues: emptyDefaults,
  });

  const openCreateDialog = () => {
    setEditingSender(null);
    setFormError(null);
    reset({
      ...emptyDefaults,
      is_default: (sendersQuery.data?.length ?? 0) === 0,
    });
    setDialogOpen(true);
  };

  const openEditDialog = (sender: Sender) => {
    setEditingSender(sender);
    setFormError(null);
    reset({
      name: sender.name,
      phone: sender.phone,
      address: sender.address,
      province: sender.province,
      city: sender.city,
      district: sender.district,
      subdistrict: sender.subdistrict ?? '',
      postal_code: sender.postal_code,
      is_default: sender.is_default,
    });
    setDialogOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: (values: SenderFormValues) => {
      const payload = {
        ...values,
        subdistrict: values.subdistrict?.trim() ? values.subdistrict.trim() : null,
      };
      return editingSender
        ? updateSenderRequest(editingSender.id, payload)
        : createSenderRequest(payload);
    },
    onSuccess: (response) => {
      void queryClient.invalidateQueries({ queryKey: ['senders'], refetchType: 'all' });
      void queryClient.invalidateQueries({ queryKey: ['shipments', 'summary'] });
      setDialogOpen(false);
      setFeedback({ tone: 'success', message: response.message });
    },
    onError: (error) => {
      setFormError(error instanceof ApiError ? error.message : t.senders.saveError);
    },
  });

  const setDefaultMutation = useMutation({
    mutationFn: (sender: Sender) =>
      updateSenderRequest(sender.id, {
        name: sender.name,
        phone: sender.phone,
        address: sender.address,
        province: sender.province,
        city: sender.city,
        district: sender.district,
        subdistrict: sender.subdistrict,
        postal_code: sender.postal_code,
        is_default: true,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['senders'] });
      void queryClient.invalidateQueries({ queryKey: ['shipments', 'summary'] });
      setFeedback({ tone: 'success', message: t.senders.defaultUpdated });
    },
    onError: (error) => {
      setFeedback({
        tone: 'error',
        message: error instanceof ApiError ? error.message : t.senders.defaultError,
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteSenderRequest(id),
    onSuccess: (response) => {
      void queryClient.invalidateQueries({ queryKey: ['senders'] });
      void queryClient.invalidateQueries({ queryKey: ['shipments', 'summary'] });
      setDeletingSender(null);
      setFeedback({ tone: 'success', message: response.message });
    },
    onError: (error) => {
      setDeletingSender(null);
      setFeedback({
        tone: 'error',
        message: error instanceof ApiError ? error.message : t.senders.deleteError,
      });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.senders.title}
        description={t.senders.description}
        actions={<Button onClick={openCreateDialog}>{t.senders.addSender}</Button>}
      />

      {feedback ? (
        <Alert
          tone={feedback.tone}
          title={feedback.tone === 'success' ? t.common.updated : t.common.actionBlocked}
        >
          {feedback.message}
        </Alert>
      ) : null}

      {sendersQuery.isPending ? (
        <LoadingState title={t.senders.loadingTitle} description={t.senders.loadingDesc} />
      ) : sendersQuery.isError ? (
        <ErrorState
          title={t.senders.errorTitle}
          description={
            sendersQuery.error instanceof ApiError
              ? sendersQuery.error.message
              : t.senders.errorFallback
          }
          onRetry={() => void sendersQuery.refetch()}
        />
      ) : sendersQuery.data.length === 0 ? (
        <EmptyState
          title={t.senders.emptyTitle}
          description={t.senders.emptyDesc}
          action={<Button onClick={openCreateDialog}>{t.senders.addSender}</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {sendersQuery.data.map((sender) => (
            <Card key={sender.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle>{sender.name}</CardTitle>
                  {sender.is_default ? <Badge tone="teal">{t.senders.defaultBadge}</Badge> : null}
                </div>
                <p className="font-mono text-xs text-[var(--text-secondary)]">{sender.phone}</p>
              </CardHeader>
              <CardContent className="space-y-1 text-sm text-[var(--text-secondary)]">
                <p className="text-[var(--text-primary)]">{sender.address}</p>
                <p>
                  {[sender.subdistrict, sender.district, sender.city].filter(Boolean).join(', ')}
                </p>
                <p>
                  {sender.province}{' '}
                  <span className="font-mono font-medium text-[var(--text-primary)]">
                    {sender.postal_code}
                  </span>
                </p>
              </CardContent>
              <CardFooter>
                <div className="flex flex-wrap items-center gap-2">
                  {!sender.is_default ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={setDefaultMutation.isPending}
                      onClick={() => setDefaultMutation.mutate(sender)}
                    >
                      {t.senders.setDefault}
                    </Button>
                  ) : null}
                  <Button variant="outline" size="sm" onClick={() => openEditDialog(sender)}>
                    {t.common.edit}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={deleteMutation.isPending}
                    onClick={() => setDeletingSender(sender)}
                    className="text-[#b42318] dark:text-[#fca5a5]"
                  >
                    {t.common.delete}
                  </Button>
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editingSender ? t.senders.editDialogTitle : t.senders.addDialogTitle}
        description={t.senders.dialogDesc}
      >
        <form
          onSubmit={handleSubmit((values) => saveMutation.mutate(values))}
          noValidate
          className="space-y-4"
        >
          {formError ? (
            <Alert tone="error" title={t.senders.formErrorTitle}>
              {formError}
            </Alert>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="sender-name" label={t.senders.nameLabel} required error={errors.name?.message}>
              <Input
                id="sender-name"
                placeholder={t.senders.namePlaceholder}
                aria-invalid={Boolean(errors.name)}
                {...register('name')}
              />
            </FormField>

            <FormField id="sender-phone" label={t.senders.phoneLabel} required error={errors.phone?.message}>
              <Input
                id="sender-phone"
                placeholder="0812xxxxxxxx"
                aria-invalid={Boolean(errors.phone)}
                {...register('phone')}
              />
            </FormField>
          </div>

          <FormField id="sender-address" label={t.senders.addressLabel} required error={errors.address?.message}>
            <Input
              id="sender-address"
              placeholder={t.senders.addressPlaceholder}
              aria-invalid={Boolean(errors.address)}
              {...register('address')}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="sender-province" label={t.shipmentForm.provinceLabel} required error={errors.province?.message}>
              <Input
                id="sender-province"
                placeholder={t.shipmentForm.provinceLabel}
                aria-invalid={Boolean(errors.province)}
                {...register('province')}
              />
            </FormField>

            <FormField id="sender-city" label={t.shipmentForm.cityLabel} required error={errors.city?.message}>
              <Input
                id="sender-city"
                placeholder={t.shipmentForm.cityLabel}
                aria-invalid={Boolean(errors.city)}
                {...register('city')}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField id="sender-district" label={t.shipmentForm.districtLabel} required error={errors.district?.message}>
              <Input
                id="sender-district"
                placeholder={t.shipmentForm.districtLabel}
                aria-invalid={Boolean(errors.district)}
                {...register('district')}
              />
            </FormField>

            <FormField id="sender-subdistrict" label={t.shipmentForm.subdistrictLabel} error={errors.subdistrict?.message}>
              <Input
                id="sender-subdistrict"
                placeholder={t.shipmentForm.subdistrictPlaceholder}
                {...register('subdistrict')}
              />
            </FormField>

            <FormField id="sender-postal" label={t.shipmentForm.postalCodeLabel} required error={errors.postal_code?.message}>
              <Input
                id="sender-postal"
                placeholder="40111"
                aria-invalid={Boolean(errors.postal_code)}
                {...register('postal_code')}
              />
            </FormField>
          </div>

          <label
            htmlFor="sender-default"
            className="flex min-h-11 items-center gap-2.5 text-sm font-medium text-[var(--text-primary)]"
          >
            <input
              id="sender-default"
              type="checkbox"
              className="h-4 w-4 rounded border-[var(--border-control)] accent-[var(--accent-primary)]"
              {...register('is_default')}
            />
            <span>{t.senders.useAsDefault}</span>
          </label>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" isLoading={saveMutation.isPending}>
              {saveMutation.isPending
                ? t.common.saving
                : editingSender
                  ? t.senders.saveChanges
                  : t.senders.saveProfile}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingSender)}
        onClose={() => setDeletingSender(null)}
        title={t.senders.deleteConfirmTitle}
        description={
          deletingSender
            ? `${deletingSender.name}: ${t.senders.deleteConfirmDesc}`
            : t.senders.deleteConfirmDesc
        }
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deletingSender) {
            deleteMutation.mutate(deletingSender.id);
          }
        }}
      />
    </div>
  );
}
