import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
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

interface LoginFormValues {
  email: string;
  password: string;
}

export function LoginPage() {
  const { login } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);

  const loginSchema = useMemo(
    () =>
      z.object({
        email: z
          .string()
          .trim()
          .min(1, t.auth.validation.emailRequired)
          .email(t.auth.validation.emailInvalid),
        password: z.string().min(1, t.auth.validation.passwordRequired),
      }),
    [t],
  );

  const redirectTo =
    (location.state as { from?: string } | null)?.from &&
    (location.state as { from?: string }).from !== '/login'
      ? (location.state as { from: string }).from
      : '/';

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      await login(values);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        Object.entries(error.fieldErrors).forEach(([field, messages]) => {
          if ((field === 'email' || field === 'password') && messages[0]) {
            setError(field, { message: messages[0] });
          }
        });
        setServerError(error.message);
      } else {
        setServerError(t.auth.unableSignIn);
      }
    }
  };

  return (
    <AuthLayout title={t.auth.loginTitle} subtitle={t.auth.loginSubtitle}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError ? (
          <Alert tone="error" title={t.auth.signInFailed}>
            {serverError}
          </Alert>
        ) : null}

        <FormField id="login-email" label={t.auth.emailLabel} required error={errors.email?.message}>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="operator@shipflow.local"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'login-email-error' : undefined}
            {...register('email')}
          />
        </FormField>

        <FormField
          id="login-password"
          label={t.auth.passwordLabel}
          required
          error={errors.password?.message}
        >
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            placeholder={t.auth.passwordPlaceholder}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'login-password-error' : undefined}
            {...register('password')}
          />
        </FormField>

        <Button type="submit" className="w-full" isLoading={isSubmitting}>
          {isSubmitting ? t.auth.signingIn : t.auth.signInButton}
        </Button>

        <p className="pt-2 text-center text-sm text-[var(--text-secondary)]">
          {t.auth.needAccount}{' '}
          <Link
            to="/register"
            className="font-semibold text-[var(--core-teal)] underline underline-offset-4 hover:opacity-85"
          >
            {t.auth.createAccountLink}
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
