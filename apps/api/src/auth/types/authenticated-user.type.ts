export interface AuthenticatedUser {
  id: string;
  email: string;
  role: 'SUPER_ADMIN' | 'TRAVEL_COMPANY' | 'DRIVER';
  status: 'PENDING_APPROVAL' | 'PENDING_VERIFICATION' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';
}
