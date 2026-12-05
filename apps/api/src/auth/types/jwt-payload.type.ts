export interface JwtPayload {
  sub: string;
  role: 'SUPER_ADMIN' | 'TRAVEL_COMPANY' | 'DRIVER';
  status: 'PENDING_APPROVAL' | 'PENDING_VERIFICATION' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';
  type: 'access' | 'refresh';
}
