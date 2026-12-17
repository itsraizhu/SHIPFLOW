import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchSendersRequest } from '@/features/senders/senders-api';
import { fetchRecipientsRequest, type Recipient } from '@/features/recipients/recipients-api';
import { fetchCouriersRequest } from '@/features/couriers/couriers-api';
import {
  createShipmentRequest,
  fetchShipmentRequest,
  updateShipmentRequest,
  type ShipmentMutationPayload,
} from '@/features/shipments/shipments-api';
import { useI18n } from '@/features/i18n/I18nContext';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Alert, InternalBoundaryBanner } from '@/components/ui/alert';
import { ErrorState, LoadingState } from '@/components/ui/data-state';
import { ApiError } from '@/lib/api-client';

interface ShipmentFormValues {
  sender_id: string;
  recipient_id: string;
  save_new_recipient: boolean;
  recipient: {
    name: string;
    phone: string;
    address: string;
    province: string;
    city: string;
    district: string;
    subdistrict?: string;
    postal_code: string;
  };
  courier_id: string;
  courier_service_id: string;
  weight: string;
  package_type: string;
  length_cm: string;
  width_cm: string;
  height_cm: string;
  shipping_cost: string;
  notes?: string;
  items: Array<{ item_name: string; quantity: string }>;
}

const PACKAGE_TYPE_KEYS = ['box', 'pouch', 'envelope', 'tube', 'cargo', 'other'] as const;

export function ShipmentFormPage() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const shipmentId = id ? Number(id) : null;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const [serverError, setServerError] = useState<string | null>(null);
  const [recipientSearch, setRecipientSearch] = useState('');
  const [linkedRecipient, setLinkedRecipient] = useState<Recipient | null>(null);
  const issueOnSubmitRef = useRef(false);

  const shipmentFormSchema = useMemo(() => {
    const optionalPositiveNumber = z
      .string()
      .trim()
      .refine(
        (val) => val === '' || (!Number.isNaN(Number(val)) && Number(val) > 0),
        t.shipmentForm.validation.positiveOrBlank,
      );

    const optionalNonNegativeNumber = z
      .string()
      .trim()
      .refine(
        (val) => val === '' || (!Number.isNaN(Number(val)) && Number(val) >= 0),
        t.shipmentForm.validation.nonNegativeOrBlank,
      );

    return z.object({
      sender_id: z.string().min(1, t.shipmentForm.validation.selectSender),
      recipient_id: z.string(),
      save_new_recipient: z.boolean(),
      recipient: z.object({
        name: z.string().trim().min(2, t.shipmentForm.validation.recipientName).max(160),
        phone: z.string().trim().min(6, t.shipmentForm.validation.recipientPhone).max(40),
        address: z.string().trim().min(5, t.shipmentForm.validation.recipientAddress).max(1000),
        province: z.string().trim().min(2, t.shipmentForm.validation.province).max(120),
        city: z.string().trim().min(2, t.shipmentForm.validation.city).max(120),
        district: z.string().trim().min(2, t.shipmentForm.validation.district).max(120),
        subdistrict: z.string().trim().max(120).optional(),
        postal_code: z.string().trim().min(4, t.shipmentForm.validation.postalCode).max(20),
      }),
      courier_id: z.string().min(1, t.shipmentForm.validation.selectCourier),
      courier_service_id: z.string(),
      weight: z
        .string()
        .trim()
        .min(1, t.shipmentForm.validation.weightRequired)
        .refine(
          (val) => !Number.isNaN(Number(val)) && Number(val) > 0,
          t.shipmentForm.validation.weightPositive,
        ),
      package_type: z.string().trim().min(2, t.shipmentForm.validation.packageType).max(60),
      length_cm: optionalPositiveNumber,
      width_cm: optionalPositiveNumber,
      height_cm: optionalPositiveNumber,
      shipping_cost: optionalNonNegativeNumber,
      notes: z.string().max(1000).optional(),
      items: z
        .array(
          z.object({
            item_name: z.string().trim().min(1, t.shipmentForm.validation.itemName).max(200),
            quantity: z
              .string()
              .trim()
              .refine(
                (val) => /^\d+$/.test(val) && Number(val) >= 1,
                t.shipmentForm.validation.itemQty,
              ),
          }),
        )
        .min(1, t.shipmentForm.validation.itemsMin),
    });
  }, [t]);

  const sendersQuery = useQuery({
    queryKey: ['senders'],
    queryFn: async () => (await fetchSendersRequest()).data,
  });

  const recipientsQuery = useQuery({
    queryKey: ['recipients', { search: recipientSearch, per_page: 50 }],
    queryFn: async () =>
      (await fetchRecipientsRequest({ search: recipientSearch || undefined, per_page: 50 })).data,
  });

  const couriersQuery = useQuery({
    queryKey: ['couriers', { activeOnly: !isEditMode }],
    queryFn: async () => (await fetchCouriersRequest(!isEditMode)).data,
  });

  const existingShipmentQuery = useQuery({
    queryKey: ['shipments', shipmentId],
    queryFn: async () => (await fetchShipmentRequest(shipmentId!)).data,
    enabled: isEditMode && Boolean(shipmentId),
  });

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ShipmentFormValues>({
    resolver: zodResolver(shipmentFormSchema),
    defaultValues: {
      sender_id: '',
      recipient_id: '',
      save_new_recipient: false,
      recipient: {
        name: '',
        phone: '',
        address: '',
        province: '',
        city: '',
        district: '',
        subdistrict: '',
        postal_code: '',
      },
      courier_id: '',
      courier_service_id: '',
      weight: '1',
      package_type: 'box',
      length_cm: '',
      width_cm: '',
      height_cm: '',
      shipping_cost: '',
      notes: '',
      items: [{ item_name: '', quantity: '1' }],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'items' });

  const selectedSenderId = watch('sender_id');
  const selectedRecipientId = watch('recipient_id');
  const watchedRecipientName = watch('recipient.name');
  const watchedRecipientPhone = watch('recipient.phone');
  const selectedCourierId = watch('courier_id');

  useEffect(() => {
    if (!isEditMode && sendersQuery.data && sendersQuery.data.length > 0 && !selectedSenderId) {
      const defaultSender = sendersQuery.data.find((s) => s.is_default) ?? sendersQuery.data[0];
      setValue('sender_id', String(defaultSender.id));
    }
  }, [isEditMode, sendersQuery.data, selectedSenderId, setValue]);

  useEffect(() => {
    const shipment = existingShipmentQuery.data;
    if (isEditMode && shipment) {
      reset({
        sender_id: shipment.sender_id ? String(shipment.sender_id) : '',
        recipient_id: shipment.recipient_id ? String(shipment.recipient_id) : '',
        save_new_recipient: false,
        recipient: {
          name: shipment.recipient_snapshot.name ?? '',
          phone: shipment.recipient_snapshot.phone ?? '',
          address: shipment.recipient_snapshot.address ?? '',
          province: shipment.recipient_snapshot.province ?? '',
          city: shipment.recipient_snapshot.city ?? '',
          district: shipment.recipient_snapshot.district ?? '',
          subdistrict: shipment.recipient_snapshot.subdistrict ?? '',
          postal_code: shipment.recipient_snapshot.postal_code ?? '',
        },
        courier_id: String(shipment.courier_id),
        courier_service_id: shipment.courier_service_id ? String(shipment.courier_service_id) : '',
        weight: String(shipment.weight),
        package_type: shipment.package_type,
        length_cm:
          shipment.dimensions?.length_cm != null ? String(shipment.dimensions.length_cm) : '',
        width_cm:
          shipment.dimensions?.width_cm != null ? String(shipment.dimensions.width_cm) : '',
        height_cm:
          shipment.dimensions?.height_cm != null ? String(shipment.dimensions.height_cm) : '',
        shipping_cost: shipment.shipping_cost != null ? String(shipment.shipping_cost) : '',
        notes: shipment.notes ?? '',
        items:
          shipment.items && shipment.items.length > 0
            ? shipment.items.map((item) => ({
                item_name: item.item_name,
                quantity: String(item.quantity),
              }))
            : [{ item_name: '', quantity: '1' }],
      });
    }
  }, [isEditMode, existingShipmentQuery.data, reset]);

  // Auto-unlink saved recipient_id when the operator overwrites recipient name or phone.
  useEffect(() => {
    if (!selectedRecipientId || !linkedRecipient) {
      return;
    }
    const nameChanged = watchedRecipientName.trim() !== linkedRecipient.name.trim();
    const phoneChanged = watchedRecipientPhone.trim() !== linkedRecipient.phone.trim();
    if (nameChanged || phoneChanged) {
      setValue('recipient_id', '');
      setLinkedRecipient(null);
    }
  }, [selectedRecipientId, linkedRecipient, watchedRecipientName, watchedRecipientPhone, setValue]);

  const recipientOptions = useMemo(() => {
    const list = recipientsQuery.data ?? [];
    if (linkedRecipient && !list.some((r) => r.id === linkedRecipient.id)) {
      return [linkedRecipient, ...list];
    }
    return list;
  }, [recipientsQuery.data, linkedRecipient]);

  const handleSavedRecipientChange = (recipientIdValue: string) => {
    setValue('recipient_id', recipientIdValue);
    if (!recipientIdValue) {
      setLinkedRecipient(null);
      return;
    }
    const found = recipientOptions.find((r) => String(r.id) === recipientIdValue);
    if (found) {
      setLinkedRecipient(found);
      setValue('save_new_recipient', false);
      setValue('recipient.name', found.name, { shouldValidate: true });
      setValue('recipient.phone', found.phone, { shouldValidate: true });
      setValue('recipient.address', found.address, { shouldValidate: true });
      setValue('recipient.province', found.province, { shouldValidate: true });
      setValue('recipient.city', found.city, { shouldValidate: true });
      setValue('recipient.district', found.district, { shouldValidate: true });
      setValue('recipient.subdistrict', found.subdistrict ?? '');
      setValue('recipient.postal_code', found.postal_code, { shouldValidate: true });
    }
  };

  const selectedSender = (sendersQuery.data ?? []).find((s) => String(s.id) === selectedSenderId);
  const existingCourierId = existingShipmentQuery.data?.courier_id;
  const existingServiceId = existingShipmentQuery.data?.courier_service_id;

  const selectableCouriers = useMemo(() => {
    const all = couriersQuery.data ?? [];
    if (!isEditMode) return all;
    return all.filter((c) => c.is_active || c.id === existingCourierId);
  }, [couriersQuery.data, isEditMode, existingCourierId]);

  const selectedCourier = selectableCouriers.find((c) => String(c.id) === selectedCourierId);
  const availableServices = useMemo(() => {
    const services = selectedCourier?.services ?? [];
    if (!isEditMode) return services;
    return services.filter((s) => s.is_active || s.id === existingServiceId);
  }, [selectedCourier, isEditMode, existingServiceId]);

  const saveMutation = useMutation({
    mutationFn: (values: ShipmentFormValues) => {
      const hasDimensions = Boolean(values.length_cm || values.width_cm || values.height_cm);
      const payload: ShipmentMutationPayload = {
        sender_id: Number(values.sender_id),
        recipient_id: values.recipient_id ? Number(values.recipient_id) : null,
        save_new_recipient: !values.recipient_id ? values.save_new_recipient : false,
        recipient: {
          name: values.recipient.name,
          phone: values.recipient.phone,
          address: values.recipient.address,
          province: values.recipient.province,
          city: values.recipient.city,
          district: values.recipient.district,
          subdistrict: values.recipient.subdistrict?.trim() || null,
          postal_code: values.recipient.postal_code,
        },
        courier_id: Number(values.courier_id),
        courier_service_id: values.courier_service_id ? Number(values.courier_service_id) : null,
        weight: Number(values.weight),
        package_type: values.package_type,
        dimensions: hasDimensions
          ? {
              length_cm: values.length_cm ? Number(values.length_cm) : null,
              width_cm: values.width_cm ? Number(values.width_cm) : null,
              height_cm: values.height_cm ? Number(values.height_cm) : null,
            }
          : null,
        shipping_cost: values.shipping_cost !== '' ? Number(values.shipping_cost) : null,
        notes: values.notes?.trim() ? values.notes.trim() : null,
        items: values.items.map((item) => ({
          item_name: item.item_name.trim(),
          quantity: Number(item.quantity),
        })),
        issue_now: !isEditMode && issueOnSubmitRef.current,
      };

      return isEditMode && shipmentId
        ? updateShipmentRequest(shipmentId, payload)
        : createShipmentRequest(payload);
    },
    onSuccess: (response) => {
      void queryClient.invalidateQueries({ queryKey: ['shipments'] });
      void queryClient.invalidateQueries({ queryKey: ['recipients'] });
      navigate(`/shipments/${response.data.id}`);
    },
    onError: (error) => {
      setServerError(error instanceof ApiError ? error.message : t.shipmentForm.saveErrorFallback);
    },
  });

  const isLoading =
    sendersQuery.isPending ||
    couriersQuery.isPending ||
    (isEditMode && existingShipmentQuery.isPending);

  if (isLoading) {
    return (
      <LoadingState
        title={isEditMode ? t.shipmentForm.loadingEditTitle : t.shipmentForm.loadingCreateTitle}
        description={t.shipmentForm.loadingDesc}
      />
    );
  }

  if (isEditMode && existingShipmentQuery.isError) {
    return (
      <ErrorState
        title={t.shipmentForm.loadErrorTitle}
        description={
          existingShipmentQuery.error instanceof ApiError
            ? existingShipmentQuery.error.message
            : t.shipmentForm.loadErrorFallback
        }
        onRetry={() => void existingShipmentQuery.refetch()}
      />
    );
  }

  if (isEditMode && existingShipmentQuery.data && existingShipmentQuery.data.status !== 'draft') {
    return (
      <div className="space-y-4">
        <PageHeader
          title={t.shipmentForm.editUnavailableTitle}
          description={t.shipmentForm.editUnavailableDesc}
        />
        <Alert tone="warning" title={t.shipmentForm.notDraftTitle}>
          {t.shipmentForm.notDraftBody}
        </Alert>
        <Link
          to={`/shipments/${existingShipmentQuery.data.id}`}
          className="inline-flex min-h-11 items-center justify-center rounded-md bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-on-primary)]"
        >
          {t.shipmentForm.backToDetail}
        </Link>
      </div>
    );
  }

  const missingPrerequisites =
    !isEditMode &&
    ((sendersQuery.data?.length ?? 0) === 0 || (couriersQuery.data?.length ?? 0) === 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          isEditMode
            ? `${t.shipmentForm.editTitlePrefix}${shipmentId}`
            : t.shipmentForm.createTitle
        }
        description={isEditMode ? t.shipmentForm.editDesc : t.shipmentForm.createDesc}
      />

      <InternalBoundaryBanner />

      {missingPrerequisites ? (
        <Alert tone="warning" title={t.shipmentForm.prereqTitle}>
          {t.shipmentForm.prereqBeforeSender}{' '}
          <Link to="/senders" className="font-semibold underline underline-offset-4">
            {t.shipmentForm.prereqSenderLink}
          </Link>{' '}
          {t.shipmentForm.prereqBetween}{' '}
          <Link to="/couriers" className="font-semibold underline underline-offset-4">
            {t.shipmentForm.prereqCourierLink}
          </Link>{' '}
          {t.shipmentForm.prereqAfter}
        </Alert>
      ) : null}

      {serverError ? (
        <Alert tone="error" title={t.shipmentForm.saveErrorTitle}>
          {serverError}
        </Alert>
      ) : null}

      <form
        onSubmit={handleSubmit((values) => {
          setServerError(null);
          saveMutation.mutate(values);
        })}
        noValidate
        className="space-y-6"
      >
        <Card>
          <CardHeader>
            <CardTitle>{t.shipmentForm.section1Title}</CardTitle>
            <CardDescription>{t.shipmentForm.section1Desc}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormField
              id="shipment-sender"
              label={t.shipmentForm.senderProfileLabel}
              required
              error={errors.sender_id?.message}
            >
              <Select
                id="shipment-sender"
                aria-invalid={Boolean(errors.sender_id)}
                {...register('sender_id')}
              >
                <option value="">{t.shipmentForm.selectSenderPlaceholder}</option>
                {(sendersQuery.data ?? []).map((sender) => (
                  <option key={sender.id} value={String(sender.id)}>
                    {sender.name}
                    {sender.is_default ? ` ${t.shipmentForm.defaultTag}` : ''} ({sender.city})
                  </option>
                ))}
              </Select>
            </FormField>

            {selectedSender ? (
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-sm">
                <p className="font-semibold text-[var(--text-primary)]">
                  {selectedSender.name}{' '}
                  <span className="font-mono text-xs font-normal text-[var(--text-secondary)]">
                    ({selectedSender.phone})
                  </span>
                </p>
                <p className="text-[var(--text-secondary)]">
                  {selectedSender.address}, {selectedSender.district}, {selectedSender.city},{' '}
                  {selectedSender.province} {selectedSender.postal_code}
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.shipmentForm.section2Title}</CardTitle>
            <CardDescription>{t.shipmentForm.section2Desc}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                id="shipment-recipient-search"
                label={t.shipmentForm.recipientSearchLabel}
              >
                <Input
                  id="shipment-recipient-search"
                  type="search"
                  value={recipientSearch}
                  onChange={(event) => setRecipientSearch(event.target.value)}
                  placeholder={t.shipmentForm.recipientSearchPlaceholder}
                />
              </FormField>

              <FormField
                id="shipment-recipient-select"
                label={t.shipmentForm.savedRecipientLabel}
              >
                <Select
                  id="shipment-recipient-select"
                  value={selectedRecipientId}
                  onChange={(event) => handleSavedRecipientChange(event.target.value)}
                >
                  <option value="">{t.shipmentForm.enterManuallyOption}</option>
                  {recipientOptions.map((recipient) => (
                    <option key={recipient.id} value={String(recipient.id)}>
                      {recipient.name} ({recipient.phone}, {recipient.city})
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>

            {selectedRecipientId ? (
              <div className="flex justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setValue('recipient_id', '');
                    setLinkedRecipient(null);
                  }}
                >
                  {t.shipmentForm.unlinkRecipient}
                </Button>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                id="shipment-rec-name"
                label={t.shipmentForm.recipientNameLabel}
                required
                error={errors.recipient?.name?.message}
              >
                <Input
                  id="shipment-rec-name"
                  placeholder={t.shipmentForm.recipientNamePlaceholder}
                  aria-invalid={Boolean(errors.recipient?.name)}
                  {...register('recipient.name')}
                />
              </FormField>

              <FormField
                id="shipment-rec-phone"
                label={t.shipmentForm.recipientPhoneLabel}
                required
                error={errors.recipient?.phone?.message}
              >
                <Input
                  id="shipment-rec-phone"
                  placeholder="0813xxxxxxxx"
                  aria-invalid={Boolean(errors.recipient?.phone)}
                  {...register('recipient.phone')}
                />
              </FormField>
            </div>

            <FormField
              id="shipment-rec-address"
              label={t.shipmentForm.recipientAddressLabel}
              required
              error={errors.recipient?.address?.message}
            >
              <Input
                id="shipment-rec-address"
                placeholder={t.shipmentForm.recipientAddressPlaceholder}
                aria-invalid={Boolean(errors.recipient?.address)}
                {...register('recipient.address')}
              />
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                id="shipment-rec-province"
                label={t.shipmentForm.provinceLabel}
                required
                error={errors.recipient?.province?.message}
              >
                <Input
                  id="shipment-rec-province"
                  placeholder={t.shipmentForm.provinceLabel}
                  aria-invalid={Boolean(errors.recipient?.province)}
                  {...register('recipient.province')}
                />
              </FormField>

              <FormField
                id="shipment-rec-city"
                label={t.shipmentForm.cityLabel}
                required
                error={errors.recipient?.city?.message}
              >
                <Input
                  id="shipment-rec-city"
                  placeholder={t.shipmentForm.cityLabel}
                  aria-invalid={Boolean(errors.recipient?.city)}
                  {...register('recipient.city')}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField
                id="shipment-rec-district"
                label={t.shipmentForm.districtLabel}
                required
                error={errors.recipient?.district?.message}
              >
                <Input
                  id="shipment-rec-district"
                  placeholder={t.shipmentForm.districtLabel}
                  aria-invalid={Boolean(errors.recipient?.district)}
                  {...register('recipient.district')}
                />
              </FormField>

              <FormField
                id="shipment-rec-subdistrict"
                label={t.shipmentForm.subdistrictLabel}
                error={errors.recipient?.subdistrict?.message}
              >
                <Input
                  id="shipment-rec-subdistrict"
                  placeholder={t.shipmentForm.subdistrictPlaceholder}
                  {...register('recipient.subdistrict')}
                />
              </FormField>

              <FormField
                id="shipment-rec-postal"
                label={t.shipmentForm.postalCodeLabel}
                required
                error={errors.recipient?.postal_code?.message}
              >
                <Input
                  id="shipment-rec-postal"
                  placeholder="10310"
                  aria-invalid={Boolean(errors.recipient?.postal_code)}
                  {...register('recipient.postal_code')}
                />
              </FormField>
            </div>

            {!selectedRecipientId ? (
              <label
                htmlFor="shipment-save-recipient"
                className="flex min-h-11 items-center gap-2.5 text-sm font-medium text-[var(--text-primary)]"
              >
                <input
                  id="shipment-save-recipient"
                  type="checkbox"
                  className="h-4 w-4 rounded border-[var(--border-control)] accent-[var(--accent-primary)]"
                  {...register('save_new_recipient')}
                />
                <span>{t.shipmentForm.saveNewRecipientLabel}</span>
              </label>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.shipmentForm.section3Title}</CardTitle>
            <CardDescription>{t.shipmentForm.section3Desc}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              {fields.map((field, index) => (
                <div
                  key={field.id}
                  className="grid grid-cols-1 gap-3 rounded-md border border-[var(--border-subtle)] p-3 sm:grid-cols-12"
                >
                  <div className="sm:col-span-8">
                    <FormField
                      id={`item-name-${index}`}
                      label={`${t.shipmentForm.itemDescLabel} ${index + 1}`}
                      required
                      error={errors.items?.[index]?.item_name?.message}
                    >
                      <Input
                        id={`item-name-${index}`}
                        placeholder={t.shipmentForm.itemDescPlaceholder}
                        aria-invalid={Boolean(errors.items?.[index]?.item_name)}
                        {...register(`items.${index}.item_name`)}
                      />
                    </FormField>
                  </div>

                  <div className="sm:col-span-2">
                    <FormField
                      id={`item-qty-${index}`}
                      label={t.shipmentForm.qtyLabel}
                      required
                      error={errors.items?.[index]?.quantity?.message}
                    >
                      <Input
                        id={`item-qty-${index}`}
                        type="number"
                        min={1}
                        aria-invalid={Boolean(errors.items?.[index]?.quantity)}
                        {...register(`items.${index}.quantity`)}
                      />
                    </FormField>
                  </div>

                  <div className="flex items-end sm:col-span-2">
                    {fields.length > 1 ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => remove(index)}
                      >
                        {t.shipmentForm.removeItem}
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}

              <Button
                variant="outline"
                size="sm"
                onClick={() => append({ item_name: '', quantity: '1' })}
              >
                {t.shipmentForm.addAnotherItem}
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                id="shipment-weight"
                label={t.shipmentForm.weightLabel}
                required
                error={errors.weight?.message}
              >
                <Input
                  id="shipment-weight"
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="1.25"
                  aria-invalid={Boolean(errors.weight)}
                  {...register('weight')}
                />
              </FormField>

              <FormField
                id="shipment-package-type"
                label={t.shipmentForm.packageTypeLabel}
                required
                error={errors.package_type?.message}
              >
                <Select
                  id="shipment-package-type"
                  aria-invalid={Boolean(errors.package_type)}
                  {...register('package_type')}
                >
                  {PACKAGE_TYPE_KEYS.map((type) => (
                    <option key={type} value={type}>
                      {t.packageTypes[type]}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField
                id="shipment-length"
                label={t.shipmentForm.lengthLabel}
                error={errors.length_cm?.message}
              >
                <Input
                  id="shipment-length"
                  type="number"
                  step="0.1"
                  placeholder="20"
                  {...register('length_cm')}
                />
              </FormField>

              <FormField
                id="shipment-width"
                label={t.shipmentForm.widthLabel}
                error={errors.width_cm?.message}
              >
                <Input
                  id="shipment-width"
                  type="number"
                  step="0.1"
                  placeholder="15"
                  {...register('width_cm')}
                />
              </FormField>

              <FormField
                id="shipment-height"
                label={t.shipmentForm.heightLabel}
                error={errors.height_cm?.message}
              >
                <Input
                  id="shipment-height"
                  type="number"
                  step="0.1"
                  placeholder="10"
                  {...register('height_cm')}
                />
              </FormField>
            </div>

            <FormField
              id="shipment-notes"
              label={t.shipmentForm.notesLabel}
              error={errors.notes?.message}
            >
              <Input
                id="shipment-notes"
                placeholder={t.shipmentForm.notesPlaceholder}
                {...register('notes')}
              />
            </FormField>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.shipmentForm.section4Title}</CardTitle>
            <CardDescription>{t.shipmentForm.section4Desc}</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField
              id="shipment-courier"
              label={t.shipmentForm.courierLabel}
              required
              error={errors.courier_id?.message}
            >
              <Select
                id="shipment-courier"
                aria-invalid={Boolean(errors.courier_id)}
                {...register('courier_id', {
                  onChange: () => setValue('courier_service_id', ''),
                })}
              >
                <option value="">{t.shipmentForm.selectCourierPlaceholder}</option>
                {selectableCouriers.map((courier) => (
                  <option key={courier.id} value={String(courier.id)}>
                    {courier.name} ({courier.code})
                    {!courier.is_active ? ` ${t.shipmentForm.inactiveCourierHint}` : ''}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField
              id="shipment-service"
              label={t.shipmentForm.serviceLabel}
              error={errors.courier_service_id?.message}
            >
              <Select
                id="shipment-service"
                disabled={!selectedCourierId || availableServices.length === 0}
                {...register('courier_service_id')}
              >
                <option value="">
                  {availableServices.length === 0
                    ? t.shipmentForm.noServicesOption
                    : t.shipmentForm.selectServiceOption}
                </option>
                {availableServices.map((service) => (
                  <option key={service.id} value={String(service.id)}>
                    {service.name} ({service.code})
                    {!service.is_active ? ` (${t.common.inactive})` : ''}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField
              id="shipment-cost"
              label={t.shipmentForm.costLabel}
              hint={t.shipmentForm.costHint}
              error={errors.shipping_cost?.message}
            >
              <Input
                id="shipment-cost"
                type="number"
                step="0.01"
                min="0"
                placeholder="25000"
                aria-invalid={Boolean(errors.shipping_cost)}
                {...register('shipping_cost')}
              />
            </FormField>
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Link
            to={isEditMode && shipmentId ? `/shipments/${shipmentId}` : '/shipments'}
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            {t.common.cancel}
          </Link>

          {isEditMode ? (
            <Button type="submit" isLoading={saveMutation.isPending}>
              {saveMutation.isPending
                ? t.shipmentForm.savingDraft
                : t.shipmentForm.saveDraftChanges}
            </Button>
          ) : (
            <>
              <Button
                type="submit"
                variant="outline"
                disabled={missingPrerequisites}
                isLoading={saveMutation.isPending && !issueOnSubmitRef.current}
                onClick={() => {
                  issueOnSubmitRef.current = false;
                }}
              >
                {t.shipmentForm.saveAsDraft}
              </Button>
              <Button
                type="submit"
                disabled={missingPrerequisites}
                isLoading={saveMutation.isPending && issueOnSubmitRef.current}
                onClick={() => {
                  issueOnSubmitRef.current = true;
                }}
              >
                {t.shipmentForm.createAndIssue}
              </Button>
            </>
          )}
        </div>
      </form>
    </div>
  );
}
