import { NextResponse } from 'next/server';
import { MAX_IMAGES_PER_REQUEST, MAX_IMAGE_EDGE, PROVIDER } from '@/lib/ai';

export const runtime = 'nodejs';
// Must be read at request time, not baked in at build time, or the provider
// configured on the deployment is ignored.
export const dynamic = 'force-dynamic';

/** The browser batches pages, but only the server knows which provider is configured. */
export async function GET() {
  return NextResponse.json({
    provider: PROVIDER,
    maxImagesPerRequest: MAX_IMAGES_PER_REQUEST,
    maxImageEdge: MAX_IMAGE_EDGE,
  });
}
