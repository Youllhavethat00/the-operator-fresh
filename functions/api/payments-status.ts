import handler from '../../api/payments-status';
import { adapt } from '../_lib/adapter';

export const onRequest = adapt(handler);
