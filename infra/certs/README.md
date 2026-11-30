# Supabase database CA certificate

For verified TLS in production, download the project's `prod-ca-2021.crt` from Supabase Dashboard → Database → Settings → SSL Configuration and save it in this directory with that filename. The certificate is public trust material, not a password.

Docker Compose mounts this directory read-only at `/run/certs`. When the certificate is present, the backend verifies the certificate chain and pooler hostname. Production backend startup requires the certificate. Development keeps TLS encryption enabled but falls back to unverified TLS until the CA file is added.
