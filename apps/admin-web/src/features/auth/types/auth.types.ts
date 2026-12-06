export type AdminUser = {
  id: string;
  email: string;
  role: 'SUPER_ADMIN';
  status: 'ACTIVE';
};

export type WebAuthSession = {
  accessToken: string;
  expiresIn: string;
  user: AdminUser;
};
