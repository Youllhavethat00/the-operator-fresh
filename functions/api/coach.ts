import handler from '../../api/coach';
import { adapt } from '../_lib/adapter';

export const onRequest = adapt(handler);
