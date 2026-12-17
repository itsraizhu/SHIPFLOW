import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchSettingsRequest,
  probeApiHealthRequest,
  updateSettingsRequest,
  type UserSettings,
} from '@/features/settings/settings-api';
import { useTheme } from '@/features/theme/ThemeContext';
import { useI18n } from '@/features/i18n/I18nContext';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { ErrorState, LoadingState } from '@/components/ui/data-state';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  ApiError,
  getApiBaseUrl,
  getDefaultApiBaseUrl,
  setCustomApiBaseUrl,
} from '@/lib/api-client';
import { getRuntimeLabel, isTauriDesktop } from '@/lib/runtime';

const settingsSchema = z.object({
  default_paper_size: z.enum(['100x150mm', 'A4']),
  theme: z.enum(['light', 'dark', 'system']),
  locale: z.enum(['en', 'id']),
});

type SettingsFormValues = z.infer<typeof settingsSchema>;

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { theme: activeTheme, setTheme } = useTheme();
  const { locale: activeLocale, setLocale, t } = useI18n();
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [apiUrlInput, setApiUrlInput] = useState<string>(() => getApiBaseUrl());
  const [apiUrlNotice, setApiUrlNotice] = useState<{
    tone: 'success' | 'error';
    title: string;
    message: string;
  } | null>(null);

  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: async () => {
      const response = await fetchSettingsRequest();
      return response.data.settings;
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      default_paper_size: '100x150mm',
      theme: activeTheme,
      locale: activeLocale,
    },
  });

  useEffect(() => {
    if (settingsQuery.data) {
      const resolvedTheme =
        settingsQuery.data.theme === 'dark' ||
        settingsQuery.data.theme === 'light' ||
        settingsQuery.data.theme === 'system'
          ? settingsQuery.data.theme
          : activeTheme;
      const resolvedLocale =
        settingsQuery.data.locale === 'id' || settingsQuery.data.locale === 'en'
          ? settingsQuery.data.locale
          : activeLocale;
      reset({
        default_paper_size: settingsQuery.data.default_paper_size,
        theme: resolvedTheme,
        locale: resolvedLocale,
      });
    }
  }, [settingsQuery.data, reset, activeTheme, activeLocale]);

  const updateMutation = useMutation({
    mutationFn: (values: Partial<UserSettings>) => updateSettingsRequest(values),
    onSuccess: (response, variables) => {
      queryClient.setQueryData(['settings'], response.data.settings);
      if (
        variables.theme === 'light' ||
        variables.theme === 'dark' ||
        variables.theme === 'system'
      ) {
        setTheme(variables.theme);
      }
      if (variables.locale === 'en' || variables.locale === 'id') {
        setLocale(variables.locale);
      }
      setSaveError(null);
      setSavedNotice(t.settings.savedMessage);
    },
    onError: (error) => {
      setSavedNotice(null);
      setSaveError(error instanceof ApiError ? error.message : t.settings.saveErrorFallback);
    },
  });

  const probeMutation = useMutation({
    mutationFn: (url: string) => probeApiHealthRequest(url),
    onSuccess: (health) => {
      setApiUrlNotice({
        tone: 'success',
        title: t.settings.testSuccessTitle,
        message: `${health.service} (${health.version})`,
      });
    },
    onError: (error) => {
      setApiUrlNotice({
        tone: 'error',
        title: t.settings.testFailedTitle,
        message: error instanceof ApiError ? error.message : t.common.apiUnreachable,
      });
    },
  });

  const onSubmit = (values: SettingsFormValues) => {
    setSavedNotice(null);
    setSaveError(null);
    updateMutation.mutate(values);
  };

  const handleSaveEndpoint = () => {
    if (!isValidHttpUrl(apiUrlInput)) {
      setApiUrlNotice({
        tone: 'error',
        title: t.settings.endpointErrorTitle,
        message: t.settings.endpointInvalidUrl,
      });
      return;
    }
    setCustomApiBaseUrl(apiUrlInput);
    setApiUrlNotice({
      tone: 'success',
      title: t.settings.endpointUpdatedTitle,
      message: t.settings.endpointSaved,
    });
  };

  const handleTestEndpoint = () => {
    if (!isValidHttpUrl(apiUrlInput)) {
      setApiUrlNotice({
        tone: 'error',
        title: t.settings.endpointErrorTitle,
        message: t.settings.endpointInvalidUrl,
      });
      return;
    }
    setApiUrlNotice(null);
    probeMutation.mutate(apiUrlInput);
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t.settings.title} description={t.settings.description} />

      {settingsQuery.isPending ? (
        <LoadingState title={t.settings.loadingTitle} description={t.settings.loadingDesc} />
      ) : settingsQuery.isError ? (
        <ErrorState
          title={t.settings.errorTitle}
          description={
            settingsQuery.error instanceof ApiError
              ? settingsQuery.error.message
              : t.settings.errorFallback
          }
          onRetry={() => void settingsQuery.refetch()}
        />
      ) : (
        <Card className="max-w-2xl">
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <CardHeader>
              <CardTitle>{t.settings.cardTitle}</CardTitle>
              <CardDescription>{t.settings.cardDesc}</CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              {savedNotice ? (
                <Alert tone="success" title={t.settings.savedTitle}>
                  {savedNotice}
                </Alert>
              ) : null}

              {saveError ? (
                <Alert tone="error" title={t.settings.saveErrorTitle}>
                  {saveError}
                </Alert>
              ) : null}

              <FormField
                id="settings-paper-size"
                label={t.settings.paperSizeLabel}
                hint={t.settings.paperSizeHint}
                error={errors.default_paper_size?.message}
              >
                <Select
                  id="settings-paper-size"
                  aria-invalid={Boolean(errors.default_paper_size)}
                  {...register('default_paper_size')}
                >
                  <option value="100x150mm">{t.settings.paperThermalOption}</option>
                  <option value="A4">{t.settings.paperA4Option}</option>
                </Select>
              </FormField>

              <FormField
                id="settings-locale"
                label={t.settings.languageLabel}
                hint={t.settings.languageHint}
                error={errors.locale?.message}
              >
                <Select
                  id="settings-locale"
                  aria-invalid={Boolean(errors.locale)}
                  {...register('locale')}
                >
                  <option value="id">{t.settings.langIdOption}</option>
                  <option value="en">{t.settings.langEnOption}</option>
                </Select>
              </FormField>

              <FormField
                id="settings-theme"
                label={t.settings.themeLabel}
                hint={t.settings.themeHint}
                error={errors.theme?.message}
              >
                <Select
                  id="settings-theme"
                  aria-invalid={Boolean(errors.theme)}
                  {...register('theme')}
                >
                  <option value="light">{t.settings.themeLightOption}</option>
                  <option value="dark">{t.settings.themeDarkOption}</option>
                  <option value="system">{t.settings.themeSystemOption}</option>
                </Select>
              </FormField>
            </CardContent>

            <CardFooter>
              <span className="text-xs text-[var(--text-secondary)]">{t.settings.footerNote}</span>
              <Button type="submit" isLoading={updateMutation.isPending}>
                {updateMutation.isPending ? t.common.saving : t.settings.saveButton}
              </Button>
            </CardFooter>
          </form>
        </Card>
      )}

      <Card className="max-w-2xl">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>{t.settings.runtimeCardTitle}</CardTitle>
            <Badge tone={isTauriDesktop() ? 'teal' : 'neutral'}>
              {getRuntimeLabel(activeLocale)}
            </Badge>
          </div>
          <CardDescription>{t.settings.runtimeCardDesc}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {apiUrlNotice ? (
            <Alert tone={apiUrlNotice.tone} title={apiUrlNotice.title}>
              {apiUrlNotice.message}
            </Alert>
          ) : null}

          <FormField
            id="settings-api-url"
            label={t.settings.apiUrlLabel}
            hint={`${t.settings.defaultPrefix} ${getDefaultApiBaseUrl()}`}
          >
            <Input
              id="settings-api-url"
              type="url"
              value={apiUrlInput}
              onChange={(event) => setApiUrlInput(event.target.value)}
              placeholder="http://127.0.0.1:8000/api/v1"
              className="font-mono text-xs"
            />
          </FormField>
        </CardContent>
        <CardFooter>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setCustomApiBaseUrl(null);
                setApiUrlInput(getDefaultApiBaseUrl());
                setApiUrlNotice({
                  tone: 'success',
                  title: t.settings.endpointUpdatedTitle,
                  message: t.settings.endpointReset,
                });
              }}
            >
              {t.settings.resetDefault}
            </Button>
            <Button
              variant="outline"
              size="sm"
              isLoading={probeMutation.isPending}
              onClick={handleTestEndpoint}
            >
              {probeMutation.isPending ? t.settings.testingConnection : t.settings.testConnection}
            </Button>
          </div>
          <Button size="sm" onClick={handleSaveEndpoint}>
            {t.settings.saveEndpoint}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
