import handler from '../../api/stripe-webhook';
import { adapt } from '../_lib/adapter';

export const onRequest = adapt(handler);
