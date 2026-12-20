import handler from '../../api/billing-portal';
import { adapt } from '../_lib/adapter';

export const onRequest = adapt(handler);
