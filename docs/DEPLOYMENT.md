# CoPet deployment notes

## GitHub

This repository intentionally excludes local runtime data, upload files, `.env` files, and the server credential note.

First push from a local machine with GitHub access:

```bash
git init
git add .
git commit -m "Initial CoPet MVP"
git branch -M main
git remote add origin git@github.com:<owner>/<repo>.git
git push -u origin main
```

If using HTTPS instead of SSH:

```bash
git remote add origin https://github.com/<owner>/<repo>.git
git push -u origin main
```

## Test server

The backend is a zero-dependency Node.js service. The current test deployment target is:

```text
/opt/copet
```

Runtime files live under:

```text
/opt/copet/backend/data
/opt/copet/backend/uploads
/opt/copet/backend/.env
```

Recommended production-like environment:

```bash
APP_ENV=production
APP_PORT=3000
APP_HOST=0.0.0.0
DATA_DIR=./data
UPLOAD_DIR=./uploads
PUBLIC_BASE_URL=http://110.40.173.180
JWT_SECRET=<long-random-secret>
AI_API_KEY=
AI_BASE_URL=
AI_MODEL=claude-opus-4-8
```

Health check:

```bash
curl http://110.40.173.180/api/health
```

## Mini program trial

`miniprogram/utils/config.js` currently points to:

```text
http://110.40.173.180
```

This is suitable for WeChat Developer Tools when domain validation is disabled. The server runs Node on `127.0.0.1:3000` and exposes it through nginx on port `80`.

Real phone preview/release normally requires an HTTPS domain configured in the WeChat Mini Program backend. To make that production-ready, bind a domain to the server, issue a TLS certificate, proxy it to `127.0.0.1:3000`, then change `baseUrl` to the HTTPS URL.
