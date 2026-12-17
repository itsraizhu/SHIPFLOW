import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createRecipientRequest,
  deleteRecipientRequest,
  fetchRecipientsRequest,
  updateRecipientRequest,
  type Recipient,
} from '@/features/recipients/recipients-api';
import { useI18n } from '@/features/i18n/I18nContext';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormField } from '@/components/ui/form-field';
import { Alert } from '@/components/ui/alert';
import { Dialog } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/data-state';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ApiError } from '@/lib/api-client';

interface RecipientFormValues {
  name: string;
  phone: string;
  address: string;
  province: string;
  city: string;
  district: string;
  subdistrict?: string;
  postal_code: string;
}

const emptyDefaults: RecipientFormValues = {
  name: '',
  phone: '',
  address: '',
  province: '',
  city: '',
  district: '',
  subdistrict: '',
  postal_code: '',
};

export function RecipientsPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRecipient, setEditingRecipient] = useState<Recipient | null>(null);
  const [deletingRecipient, setDeletingRecipient] = useState<Recipient | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(
    null,
  );
  const [formError, setFormError] = useState<string | null>(null);

  const recipientSchema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(2, t.recipients.validation.nameMin).max(160),
        phone: z.string().trim().min(6, t.recipients.validation.phoneMin).max(40),
        address: z.string().trim().min(5, t.recipients.validation.addressMin).max(1000),
        province: z.string().trim().min(2, t.shipmentForm.validation.province).max(120),
        city: z.string().trim().min(2, t.shipmentForm.validation.city).max(120),
        district: z.string().trim().min(2, t.shipmentForm.validation.district).max(120),
        subdistrict: z.string().trim().max(120).optional(),
        postal_code: z.string().trim().min(4, t.shipmentForm.validation.postalCode).max(20),
      }),
    [t],
  );

  const recipientsQuery = useQuery({
    queryKey: ['recipients', { search, page }],
    queryFn: () => fetchRecipientsRequest({ search, page, per_page: 15 }),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RecipientFormValues>({
    resolver: zodResolver(recipientSchema),
    defaultValues: emptyDefaults,
  });

  const openCreateDialog = () => {
    setEditingRecipient(null);
    setFormError(null);
    reset(emptyDefaults);
    setDialogOpen(true);
  };

  const openEditDialog = (recipient: Recipient) => {
    setEditingRecipient(recipient);
    setFormError(null);
    reset({
      name: recipient.name,
      phone: recipient.phone,
      address: recipient.address,
      province: recipient.province,
      city: recipient.city,
      district: recipient.district,
      subdistrict: recipient.subdistrict ?? '',
      postal_code: recipient.postal_code,
    });
    setDialogOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: (values: RecipientFormValues) => {
      const payload = {
        ...values,
        subdistrict: values.subdistrict?.trim() ? values.subdistrict.trim() : null,
      };
      return editingRecipient
        ? updateRecipientRequest(editingRecipient.id, payload)
        : createRecipientRequest(payload);
    },
    onSuccess: (response) => {
      void queryClient.invalidateQueries({ queryKey: ['recipients'], refetchType: 'all' });
      void queryClient.invalidateQueries({ queryKey: ['shipments', 'summary'] });
      setDialogOpen(false);
      setFeedback({ tone: 'success', message: response.message });
    },
    onError: (error) => {
      setFormError(error instanceof ApiError ? error.message : t.recipients.saveError);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteRecipientRequest(id),
    onSuccess: (response) => {
      void queryClient.invalidateQueries({ queryKey: ['recipients'] });
      void queryClient.invalidateQueries({ queryKey: ['shipments', 'summary'] });
      setDeletingRecipient(null);
      setFeedback({ tone: 'success', message: response.message });
    },
    onError: (error) => {
      setDeletingRecipient(null);
      setFeedback({
        tone: 'error',
        message: error instanceof ApiError ? error.message : t.recipients.deleteError,
      });
    },
  });

  const records = recipientsQuery.data?.data ?? [];
  const meta = recipientsQuery.data?.meta;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.recipients.title}
        description={t.recipients.description}
        actions={<Button onClick={openCreateDialog}>{t.recipients.addRecipient}</Button>}
      />

      {feedback ? (
        <Alert
          tone={feedback.tone}
          title={feedback.tone === 'success' ? t.common.updated : t.common.actionBlocked}
        >
          {feedback.message}
        </Alert>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="w-full max-w-md space-y-1.5">
          <Label htmlFor="recipient-search">{t.recipients.searchLabel}</Label>
          <Input
            id="recipient-search"
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder={t.recipients.searchPlaceholder}
          />
        </div>
        {search.trim() ? (
          <Button
            variant="outline"
            onClick={() => {
              setSearch('');
              setPage(1);
            }}
          >
            {t.common.clearSearch}
          </Button>
        ) : null}
      </div>

      {recipientsQuery.isPending ? (
        <LoadingState title={t.recipients.loadingTitle} description={t.recipients.loadingDesc} />
      ) : recipientsQuery.isError ? (
        <ErrorState
          title={t.recipients.errorTitle}
          description={
            recipientsQuery.error instanceof ApiError
              ? recipientsQuery.error.message
              : t.recipients.errorFallback
          }
          onRetry={() => void recipientsQuery.refetch()}
        />
      ) : records.length === 0 ? (
        search.trim() ? (
          <EmptyState
            title={`${t.recipients.emptySearchPrefix} "${search.trim()}"`}
            description={t.recipients.emptySearchDesc}
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setSearch('');
                  setPage(1);
                }}
              >
                {t.common.clearSearch}
              </Button>
            }
          />
        ) : (
          <EmptyState
            title={t.recipients.emptyTitle}
            description={t.recipients.emptyDesc}
            action={<Button onClick={openCreateDialog}>{t.recipients.addRecipient}</Button>}
          />
        )
      ) : (
        <div className="space-y-4">
          <TableContainer>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.recipients.colRecipient}</TableHead>
                  <TableHead>{t.recipients.colPhone}</TableHead>
                  <TableHead>{t.recipients.colDestination}</TableHead>
                  <TableHead>{t.recipients.colPostal}</TableHead>
                  <TableHead className="text-right">{t.recipients.colActions}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map((recipient) => (
                  <TableRow key={recipient.id}>
                    <TableCell className="font-semibold">{recipient.name}</TableCell>
                    <TableCell className="font-mono text-xs">{recipient.phone}</TableCell>
                    <TableCell>
                      <div className="max-w-md">
                        <p className="truncate">{recipient.address}</p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {[recipient.district, recipient.city, recipient.province].join(', ')}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{recipient.postal_code}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditDialog(recipient)}
                        >
                          {t.common.edit}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={deleteMutation.isPending}
                          onClick={() => setDeletingRecipient(recipient)}
                          className="text-[#b42318] dark:text-[#fca5a5]"
                        >
                          {t.common.delete}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          {meta && meta.last_page > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-[var(--text-secondary)]">
              <span>
                {t.shipments.pagePrefix} {meta.current_page} {t.shipments.pageOf} {meta.last_page} (
                {meta.total} {t.recipients.recipientsLabel})
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={meta.current_page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  {t.common.previous}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={meta.current_page >= meta.last_page}
                  onClick={() => setPage((p) => p + 1)}
                >
                  {t.common.next}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editingRecipient ? t.recipients.editDialogTitle : t.recipients.addDialogTitle}
        description={t.recipients.dialogDesc}
      >
        <form
          onSubmit={handleSubmit((values) => saveMutation.mutate(values))}
          noValidate
          className="space-y-4"
        >
          {formError ? (
            <Alert tone="error" title={t.recipients.formErrorTitle}>
              {formError}
            </Alert>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="recipient-name" label={t.recipients.nameLabel} required error={errors.name?.message}>
              <Input
                id="recipient-name"
                placeholder={t.recipients.namePlaceholder}
                aria-invalid={Boolean(errors.name)}
                {...register('name')}
              />
            </FormField>

            <FormField id="recipient-phone" label={t.senders.phoneLabel} required error={errors.phone?.message}>
              <Input
                id="recipient-phone"
                placeholder="0813xxxxxxxx"
                aria-invalid={Boolean(errors.phone)}
                {...register('phone')}
              />
            </FormField>
          </div>

          <FormField id="recipient-address" label={t.recipients.addressLabel} required error={errors.address?.message}>
            <Input
              id="recipient-address"
              placeholder={t.recipients.addressPlaceholder}
              aria-invalid={Boolean(errors.address)}
              {...register('address')}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="recipient-province" label={t.shipmentForm.provinceLabel} required error={errors.province?.message}>
              <Input
                id="recipient-province"
                placeholder={t.shipmentForm.provinceLabel}
                aria-invalid={Boolean(errors.province)}
                {...register('province')}
              />
            </FormField>

            <FormField id="recipient-city" label={t.shipmentForm.cityLabel} required error={errors.city?.message}>
              <Input
                id="recipient-city"
                placeholder={t.shipmentForm.cityLabel}
                aria-invalid={Boolean(errors.city)}
                {...register('city')}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField id="recipient-district" label={t.shipmentForm.districtLabel} required error={errors.district?.message}>
              <Input
                id="recipient-district"
                placeholder={t.shipmentForm.districtLabel}
                aria-invalid={Boolean(errors.district)}
                {...register('district')}
              />
            </FormField>

            <FormField
              id="recipient-subdistrict"
              label={t.shipmentForm.subdistrictLabel}
              error={errors.subdistrict?.message}
            >
              <Input
                id="recipient-subdistrict"
                placeholder={t.shipmentForm.subdistrictPlaceholder}
                {...register('subdistrict')}
              />
            </FormField>

            <FormField id="recipient-postal" label={t.shipmentForm.postalCodeLabel} required error={errors.postal_code?.message}>
              <Input
                id="recipient-postal"
                placeholder="10310"
                aria-invalid={Boolean(errors.postal_code)}
                {...register('postal_code')}
              />
            </FormField>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" isLoading={saveMutation.isPending}>
              {saveMutation.isPending
                ? t.common.saving
                : editingRecipient
                  ? t.recipients.saveChanges
                  : t.recipients.saveRecipient}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingRecipient)}
        onClose={() => setDeletingRecipient(null)}
        title={t.recipients.deleteConfirmTitle}
        description={
          deletingRecipient
            ? `${deletingRecipient.name}: ${t.recipients.deleteConfirmDesc}`
            : t.recipients.deleteConfirmDesc
        }
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deletingRecipient) {
            deleteMutation.mutate(deletingRecipient.id);
          }
        }}
      />
    </div>
  );
}
