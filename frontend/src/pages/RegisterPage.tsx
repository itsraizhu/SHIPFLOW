import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { useAuth } from '@/features/auth/AuthContext';
import { useI18n } from '@/features/i18n/I18nContext';
import { ApiError } from '@/lib/api-client';

interface RegisterFormValues {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
}

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const { locale, t } = useI18n();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const registerSchema = useMemo(
    () =>
      z
        .object({
          name: z
            .string()
            .trim()
            .min(2, t.auth.validation.nameMin)
            .max(120, t.auth.validation.nameMax),
          email: z
            .string()
            .trim()
            .min(1, t.auth.validation.registerEmailRequired)
            .email(t.auth.validation.emailInvalid),
          password: z.string().min(8, t.auth.validation.passwordMin),
          password_confirmation: z.string().min(1, t.auth.validation.confirmRequired),
        })
        .refine((values) => values.password === values.password_confirmation, {
          message: t.auth.validation.confirmMismatch,
          path: ['password_confirmation'],
        }),
    [t],
  );

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      password_confirmation: '',
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await registerAccount({ ...values, locale });
      navigate('/', { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        Object.entries(error.fieldErrors).forEach(([field, messages]) => {
          if (
            (field === 'name' ||
              field === 'email' ||
              field === 'password' ||
              field === 'password_confirmation') &&
            messages[0]
          ) {
            setError(field, { message: messages[0] });
          }
        });
        setServerError(error.message);
      } else {
        setServerError(t.auth.unableRegister);
      }
    }
  };

  return (
    <AuthLayout title={t.auth.registerTitle} subtitle={t.auth.registerSubtitle}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError ? (
          <Alert tone="error" title={t.auth.registrationFailed}>
            {serverError}
          </Alert>
        ) : null}

        <FormField
          id="register-name"
          label={t.auth.operatorNameLabel}
          required
          error={errors.name?.message}
        >
          <Input
            id="register-name"
            type="text"
            autoComplete="name"
            placeholder={t.auth.operatorNamePlaceholder}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'register-name-error' : undefined}
            {...register('name')}
          />
        </FormField>

        <FormField
          id="register-email"
          label={t.auth.emailLabel}
          required
          error={errors.email?.message}
        >
          <Input
            id="register-email"
            type="email"
            autoComplete="email"
            placeholder="operator@example.com"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'register-email-error' : undefined}
            {...register('email')}
          />
        </FormField>

        <FormField
          id="register-password"
          label={t.auth.passwordLabel}
          required
          hint={t.auth.passwordHint}
          error={errors.password?.message}
        >
          <Input
            id="register-password"
            type="password"
            autoComplete="new-password"
            placeholder={t.auth.passwordMinPlaceholder}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'register-password-error' : 'register-password-hint'}
            {...register('password')}
          />
        </FormField>

        <FormField
          id="register-password-confirm"
          label={t.auth.confirmPasswordLabel}
          required
          error={errors.password_confirmation?.message}
        >
          <Input
            id="register-password-confirm"
            type="password"
            autoComplete="new-password"
            placeholder={t.auth.confirmPasswordPlaceholder}
            aria-invalid={Boolean(errors.password_confirmation)}
            aria-describedby={
              errors.password_confirmation ? 'register-password-confirm-error' : undefined
            }
            {...register('password_confirmation')}
          />
        </FormField>

        <Button type="submit" className="w-full" isLoading={isSubmitting}>
          {isSubmitting ? t.auth.creatingAccount : t.auth.createAccountButton}
        </Button>

        <p className="pt-2 text-center text-sm text-[var(--text-secondary)]">
          {t.auth.alreadyRegistered}{' '}
          <Link
            to="/login"
            className="font-semibold text-[var(--core-teal)] underline underline-offset-4 hover:opacity-85"
          >
            {t.auth.signInExistingLink}
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
