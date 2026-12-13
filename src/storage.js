'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const isServerless = Boolean(process.env.VERCEL || process.env.NOW_REGION || process.env.AWS_LAMBDA_FUNCTION_NAME);
const LOCAL_UPLOADS_DIR = isServerless
  ? path.join(os.tmpdir(), 'farhan_eam_uploads')
  : path.join(__dirname, '..', 'data', 'uploads');

function getS3Config() {
  const bucket = process.env.S3_BUCKET || '';
  const accessKeyId = process.env.S3_ACCESS_KEY_ID || '';
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY || '';
  const region = process.env.S3_REGION || 'us-east-1';
  const endpoint = (process.env.S3_ENDPOINT || '').replace(/\/+$/, '');
  const enabled = Boolean(bucket && accessKeyId && secretAccessKey);
  return { enabled, bucket, region, endpoint, accessKeyId, secretAccessKey };
}

function getStorageStatus() {
  const s3 = getS3Config();
  return {
    activeDriver: s3.enabled ? 's3' : 'local',
    s3Configured: s3.enabled,
    s3Bucket: s3.bucket || null,
    s3Region: s3.region,
    s3Endpoint: s3.endpoint || `https://${s3.bucket || 'bucket'}.s3.${s3.region}.amazonaws.com`,
    localDir: LOCAL_UPLOADS_DIR
  };
}

function hmac(key, str) {
  return crypto.createHmac('sha256', key).update(str).digest();
}

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function buildS3TargetUrl(cfg, key) {
  const cleanKey = key.split('/').map(encodeURIComponent).join('/');
  if (cfg.endpoint) {
    return `${cfg.endpoint}/${encodeURIComponent(cfg.bucket)}/${cleanKey}`;
  }
  return `https://${cfg.bucket}.s3.${cfg.region}.amazonaws.com/${cleanKey}`;
}

function signS3Request({ method, urlStr, payload, contentType, cfg }) {
  const url = new URL(urlStr);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(payload || Buffer.alloc(0));

  const headers = {
    host: url.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate
  };
  if (contentType) headers['content-type'] = contentType;

  const sortedKeys = Object.keys(headers).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${headers[k]}\n`).join('');
  const signedHeaders = sortedKeys.join(';');
  const canonicalRequest = [
    method,
    url.pathname,
    url.search ? url.search.slice(1) : '',
    canonicalHeaders,
    signedHeaders,
    payloadHash
  ].join('\n');

  const scope = `${dateStamp}/${cfg.region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
  const kDate = hmac(`AWS4${cfg.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, cfg.region);
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  return {
    ...headers,
    Authorization: `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
  };
}

async function putObject({ key, buffer, contentType }) {
  const cfg = getS3Config();
  if (cfg.enabled) {
    const urlStr = buildS3TargetUrl(cfg, key);
    const headers = signS3Request({ method: 'PUT', urlStr, payload: buffer, contentType, cfg });
    const res = await fetch(urlStr, { method: 'PUT', headers, body: buffer });
    if (!res.ok) {
      throw new Error(`S3 upload failed (${res.status}): ${await res.text()}`);
    }
    return { driver: 's3', key };
  }

  if (!fs.existsSync(LOCAL_UPLOADS_DIR)) fs.mkdirSync(LOCAL_UPLOADS_DIR, { recursive: true });
  const targetPath = path.join(LOCAL_UPLOADS_DIR, path.basename(key));
  fs.writeFileSync(targetPath, buffer);
  return { driver: 'local', key: path.basename(key) };
}

async function getObject(driver, key) {
  if (driver === 's3') {
    const cfg = getS3Config();
    if (!cfg.enabled) throw new Error('S3 credentials are not configured for this environment.');
    const urlStr = buildS3TargetUrl(cfg, key);
    const headers = signS3Request({ method: 'GET', urlStr, payload: Buffer.alloc(0), cfg });
    const res = await fetch(urlStr, { method: 'GET', headers });
    if (!res.ok) throw new Error(`S3 fetch failed (${res.status})`);
    return Buffer.from(await res.arrayBuffer());
  }

  const targetPath = path.join(LOCAL_UPLOADS_DIR, path.basename(key));
  if (!fs.existsSync(targetPath)) throw new Error('Attachment file not found.');
  return fs.readFileSync(targetPath);
}

module.exports = { putObject, getObject, getStorageStatus };
