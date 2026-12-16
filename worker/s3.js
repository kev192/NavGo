const encoder = new TextEncoder();

async function sha256Hex(data) {
  const buf = typeof data === 'string' ? encoder.encode(data) : data;
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hmacSha256(key, data) {
  const rawKey = typeof key === 'string' ? encoder.encode(key) : key;
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    rawKey,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(data)));
}

async function getSigningKey(secretAccessKey, dateStamp, region, service) {
  const kDate = await hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, service);
  return hmacSha256(kService, 'aws4_request');
}

function toAmzDates(date = new Date()) {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

function encodeS3Segment(seg) {
  return encodeURIComponent(seg).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function encodeS3Path(bucket, key) {
  const parts = [bucket, ...key.split('/').filter(Boolean)];
  return '/' + parts.map(encodeS3Segment).join('/');
}

async function s3Request(cfg, method, key, bodyText = '') {
  const rawEndpoint = String(cfg.endpoint || '').trim().replace(/\/+$/, '');
  const baseEndpoint = /^https?:\/\//i.test(rawEndpoint)
    ? rawEndpoint
    : `https://${rawEndpoint}`;
  const urlObj = new URL(baseEndpoint);
  const region = String(cfg.region || 'auto').trim() || 'auto';
  const bucket = String(cfg.bucket || '').trim();
  if (!bucket || !cfg.accessKeyId || !cfg.secretAccessKey || !urlObj.host) {
    throw new Error('S3/R2 存储配置不完整');
  }

  const canonicalUri = encodeS3Path(bucket, key);
  const targetUrl = `${urlObj.origin}${canonicalUri}`;
  const { amzDate, dateStamp } = toAmzDates();
  const payloadHash = await sha256Hex(bodyText || '');

  const headersObj = {
    host: urlObj.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (method === 'PUT') {
    headersObj['content-type'] = 'application/json; charset=utf-8';
  }

  const sortedKeys = Object.keys(headersObj).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${headersObj[k]}\n`).join('');
  const signedHeaders = sortedKeys.join(';');

  const canonicalRequest = [
    method,
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = await getSigningKey(cfg.secretAccessKey, dateStamp, region, 's3');
  const sigBytes = await hmacSha256(signingKey, stringToSign);
  const signature = Array.from(sigBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const authorization = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const fetchHeaders = {
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
    Authorization: authorization,
  };
  if (method === 'PUT') {
    fetchHeaders['content-type'] = 'application/json; charset=utf-8';
  }

  const res = await fetch(targetUrl, {
    method,
    headers: fetchHeaders,
    body: method === 'PUT' ? bodyText : undefined,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`S3 ${method} 失败 (${res.status}): ${errText.slice(0, 180)}`);
  }
  return res;
}

export async function s3PutObject(cfg, key, bodyText) {
  await s3Request(cfg, 'PUT', key, bodyText);
}

export async function s3GetObject(cfg, key) {
  const res = await s3Request(cfg, 'GET', key);
  return res.text();
}

export async function s3DeleteObject(cfg, key) {
  await s3Request(cfg, 'DELETE', key);
}
