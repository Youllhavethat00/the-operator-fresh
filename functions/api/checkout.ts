import handler from '../../api/checkout';
import { adapt } from '../_lib/adapter';

export const onRequest = adapt(handler);
