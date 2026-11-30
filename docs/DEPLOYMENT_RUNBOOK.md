# SIH26043 — Hosting Comparison & Deployment Runbook

**Project:** Digital Platform for Crowdsourcing Societal Challenges & Collaborative Problem Solving  
**Date:** 2026-11-30  
**Status:** Ready for Hosting Provider Approval (No paid resources or public deployments created)

---

## 1. Hosting Provider Comparison

| Criterion | DigitalOcean Droplet / Hetzner VPS | AWS EC2 | Railway | Render | Fly.io |
|---|---|---|---|---|---|
| **Docker Support** | Native Docker Engine | Native Docker Engine | Dockerfile / Railpack | Dockerfile | Dockerfile |
| **Docker Compose Compatibility** | **Full native support** (`docker-compose.prod.yml` as-is) | **Full native support** (`docker-compose.prod.yml` as-is) | No native single-file Compose (split into 3 services) | No native single-file Compose (`render.yaml` / 3 services) | No native Compose (split into 3 Fly apps/machines) |
| **Monthly Cost (Est.)** | ~\$5–\$12/mo (Hetzner CX22 ~€4.5, DO \$6–\$12) | ~\$15–\$30/mo (`t3.small` + EBS + egress) | ~\$10–\$25/mo (usage-based for 3 services) | ~\$21+/mo (3 paid web/private services for always-on) | ~\$10–\$20/mo (3 micro-VMs) |
| **Persistent Deployment** | Always-on VM + local volumes | Always-on VM + EBS | Always-on (paid plan) | Always-on (paid plan; free tier sleeps) | Always-on Machines |
| **Env Variable Management** | `.env` file on server (0600 perms) | `.env` or AWS SSM / Secrets Manager | Dashboard / CLI secrets | Dashboard secret env groups | `fly secrets set` |
| **Networking** | Private Docker bridge (`app`); only 80/443 public | VPC + Security Groups + Docker bridge | Private service DNS | Private network (paid services) | Private WireGuard `.internal` |
| **HTTPS Support** | Host Nginx + Let's Encrypt (`infra/nginx/https.conf.example`) or Cloudflare | ALB / Caddy / Nginx + Certbot | Automatic managed TLS | Automatic managed TLS | Automatic managed TLS |
| **Logs & Health Checks** | `docker compose logs` + Docker healthchecks | CloudWatch / `docker compose logs` | Built-in log viewer + HTTP healthcheck | Built-in logs + HTTP healthcheck | `fly logs` + HTTP checks |
| **Deployment Complexity** | Low–Medium (single `docker compose up -d`) | Medium–High (IAM, SG, VPC setup) | Low (once split into 3 services) | Low (once split into 3 services) | Medium (multi-app `fly.toml`) |
| **Architecture Suitability** | **Best fit** — runs `infra/docker-compose.prod.yml` unmodified | Strong fit, higher cost & ops overhead | Good if splitting services | Good if splitting services | Good if splitting services |

### Recommendation

**Recommended Primary Option:** **DigitalOcean Droplet** or **Hetzner Cloud VPS** (Ubuntu 24.04 LTS, ≥2 GB RAM) running Docker Engine + `infra/docker-compose.prod.yml` behind host Nginx + Let's Encrypt ([https.conf.example](file:///c:/Users/ADESH%20KUMAR/OneDrive/Desktop/Company-Prepration/Crowdsourcing/infra/nginx/https.conf.example)).  
**Why:** It directly runs the exact 3-container architecture (`frontend`, `backend`, `ai-service`) with internal Docker DNS (`http://backend:8080`, `http://ai-service:8000`), read-only cert mounting (`/run/certs/prod-ca-2021.crt`), predictable low monthly cost, and zero multi-service platform lock-in.

---

## 2. Deployment Procedure (After Provider & Domain Approval)

1. **Provision & Secure Host**:
   - Provision Ubuntu 24.04 LTS VM, install Docker Engine + Docker Compose v2, enable UFW allowing only SSH (`22`), HTTP (`80`), and HTTPS (`443`).
2. **Upload Code & Secrets**:
   - Clone repository on the host.
   - Create `.env` (chmod `600`) with production `DB_*`, `JWT_SECRET`, `AI_SERVICE_TOKEN`, `GEMINI_API_KEY`, `ALLOWED_ORIGINS=https://<your-domain>`, and optional Supabase Storage credentials.
   - Place the official Supabase CA certificate at `infra/certs/prod-ca-2021.crt` and verify:
     ```bash
     openssl x509 -in infra/certs/prod-ca-2021.crt -text -noout
     ```
3. **Database Backup & Migration Check**:
   - Confirm Supabase backup exists, then run:
     ```bash
     cd backend && npx prisma migrate status && npx prisma migrate deploy
     ```
4. **Build & Start Production Containers**:
   ```bash
   docker compose --env-file .env -f infra/docker-compose.prod.yml config --quiet
   docker compose --env-file .env -f infra/docker-compose.prod.yml build
   docker compose --env-file .env -f infra/docker-compose.prod.yml up -d
   ```
5. **Enable HTTPS Termination**:
   - Configure host Nginx using [infra/nginx/https.conf.example](file:///c:/Users/ADESH%20KUMAR/OneDrive/Desktop/Company-Prepration/Crowdsourcing/infra/nginx/https.conf.example) and issue TLS certificates with Certbot (`certbot --nginx -d <your-domain>`), setting `HTTP_PORT=127.0.0.1:8080` (or internal loopback) in `.env` if host Nginx binds `:80`/`:443`.
6. **Verify Production Stack**:
   - `curl -fsS https://<your-domain>/api/health`
   - `curl -fsS https://<your-domain>/api/health/database`
   - `curl -fsS https://<your-domain>/api/health/ai`
   - Run browser verification (Chrome/Edge) and verify security headers (`curl -I https://<your-domain>`).
