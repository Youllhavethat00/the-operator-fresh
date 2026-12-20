import handler from '../../api/review';
import { adapt } from '../_lib/adapter';

export const onRequest = adapt(handler);
