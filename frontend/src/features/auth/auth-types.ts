export interface AuthUser {
  id: number;
  name: string;
  email: string;
  created_at: string;
  updated_at: string;
}

export interface AuthSessionResponse {
  message: string;
  data: {
    user: AuthUser;
    token: string;
  };
}

export interface AuthMeResponse {
  data: {
    user: AuthUser;
  };
}

export interface LoginPayload {
  email: string;
  password: string;
  device_name?: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
  device_name?: string;
  locale?: 'en' | 'id';
}
