import { blogResponse } from '../_lib/blog';

export const onRequestGet = (ctx: any) => blogResponse(ctx.request, ctx.env, { slug: String(ctx.params.slug || '') });
