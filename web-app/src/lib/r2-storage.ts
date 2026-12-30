import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { storagePath } from './helpers';

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicUrl: string;
}

export function getR2Config(): R2Config | null {
  const accountId = (process.env.R2_ACCOUNT_ID || '').trim();
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || '').trim();
  const bucket = (process.env.R2_BUCKET || '').trim();
  const publicUrl = (process.env.R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    return null;
  }
  return { accountId, accessKeyId, secretAccessKey, bucket, publicUrl };
}

function hmac(key: crypto.BinaryLike, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

export async function putToR2(
  cfg: R2Config,
  objectKey: string,
  body: Buffer,
  contentType: string
): Promise<string> {
  const region = 'auto';
  const service = 's3';
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const endpoint = `https://${host}/${cfg.bucket}/${objectKey}`;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(body);

  const canonicalUri = `/${cfg.bucket}/${objectKey.split('/').map(encodeURIComponent).join('/')}`;
  const canonicalHeaders =
    `content-type:${contentType}\n` +
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = [
    'PUT',
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmac(`AWS4${cfg.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  const kSigning = hmac(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const res = await fetch(endpoint, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      Authorization: authorization,
    },
    body: new Uint8Array(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`R2 upload failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  if (cfg.publicUrl) {
    return `${cfg.publicUrl}/${objectKey}`;
  }
  return endpoint;
}

/**
 * Universal file uploader:
 * - Uploads to Cloudflare R2 if R2_* env vars are configured.
 * - Automatically falls back to local disk (`storage/uploads/...`) if R2 is not configured or fails.
 */
export async function uploadBufferToStorage(
  objectKey: string,
  buf: Buffer,
  contentType = 'application/octet-stream'
): Promise<{ url: string; key: string; storage: 'r2' | 'local' }> {
  const cleanKey = objectKey.replace(/^[/\\]+/, '');
  const r2 = getR2Config();
  if (r2) {
    try {
      const url = await putToR2(r2, cleanKey, buf, contentType);
      return { url, key: cleanKey, storage: 'r2' };
    } catch (err) {
      console.error('[R2 Upload fallback to local]', err);
    }
  }

  const localAbs = storagePath(`uploads/${cleanKey}`);
  await fs.mkdir(path.dirname(localAbs), { recursive: true });
  await fs.writeFile(localAbs, buf);

  return {
    url: `/api/profile/file?key=${encodeURIComponent(cleanKey)}`,
    key: cleanKey,
    storage: 'local',
  };
}

export async function uploadEmployeeFile(
  file: File,
  folder: 'photo' | 'aadhaar' | 'pan',
  userId: number
): Promise<{ url: string; key: string; storage: 'r2' | 'local' }> {
  const buf = Buffer.from(await file.arrayBuffer());
  const origExt = path.extname(file.name || '').toLowerCase().replace('.', '');
  const mimeMap: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'application/pdf': 'pdf',
  };
  const ext = mimeMap[file.type] || (['jpg', 'jpeg', 'png', 'webp', 'pdf'].includes(origExt) ? origExt : 'bin');
  const filename = `${folder}-${userId}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  const objectKey = `employees/${userId}/${filename}`;
  return uploadBufferToStorage(objectKey, buf, file.type || 'application/octet-stream');
}
