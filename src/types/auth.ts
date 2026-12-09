
export interface AuthUser {
  id: number;
  first_name: string;
  last_name: string;
  mobile_number: string;
  user_type: "customer" | "store";
  is_active: boolean;
  created_at: string;
}

export interface AuthSession {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: AuthUser;
}

export interface AuthResponse {
  status: boolean;
  msg: string;
  data: AuthSession;
}
export interface ApiResponse {
  status: boolean;
  msg: string;
  data: AuthSession;
}

export interface RefreshResponse {
  status: boolean;
  msg: string;
  data: {
    access_token: string;
    refresh_token: string;
    token_type: string;
    expires_in: number;
  };
}
