import type { LambSession, LambUser } from '@/lib/types';

export const USER: LambUser = {
  name: 'Ada Lovelace',
  email: 'ada@example.org',
  user_id: 7,
  role: 'user',
  user_type: 'creator',
  organization_role: 'member',
  launch_url: 'http://lamb.test/?token=x',
};

export const SESSION: LambSession = {
  serverUrl: 'http://lamb.test',
  token: 'stored-token',
  user: USER,
};
