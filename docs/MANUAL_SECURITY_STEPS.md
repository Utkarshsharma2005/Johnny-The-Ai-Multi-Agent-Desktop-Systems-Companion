# MANUAL SECURITY STEPS (Do These Outside The Codebase)

These steps MUST be done manually by you. The AI cannot do them safely.

## 1) ROTATE API KEYS IMMEDIATELY
- [ ] **NVIDIA NIM**: Go to https://build.nvidia.com/ and revoke the legacy key from the NVIDIA console. Generate new key.
- [ ] **OpenRouter/DeepSeek key**: Revoke the legacy key from the OpenRouter dashboard. Generate new key.
- [ ] Update local `.env` with new keys (never commit)
- [ ] Check for any usage in logs/history

## 2) REMOVE SECRETS FROM GIT HISTORY
If you pushed this repo with secrets:
```bash
# Install git-filter-repo or use BFG
# BFG example:
bfg --replace-text passwords.txt  # or remove files
git reflog expire --expire=now --all && git gc --prune=now --aggressive
git push --force
```
Or use `git filter-repo` to remove `.env` and `nvidia.api.key` from all history.

**WARNING**: Force push affects collaborators.

## 3) SECURE LOCAL ENVIRONMENT
- [ ] Create `.env` from `.env.example` only
- [ ] Set `JOHNNY_API_TOKEN` to a strong random token: `openssl rand -hex 32`
- [ ] Ensure `.env` has 600 permissions: `chmod 600 .env`
- [ ] Never share `.env` or logs containing keys

## 4) PREVENT API KEY LEAKAGE
- [ ] Use OS keyring/secret manager (pass, gnome-keyring, keychain) instead of plain .env for production
- [ ] Add pre-commit hook to scan for secrets (gitleaks/trufflehog)
- [ ] Enable git-secrets
- [ ] Never log full keys - only last 4 chars if needed

## 5) PREVENT UNAUTHORIZED ACCESS & DOS
- [ ] Keep API bound to 127.0.0.1 (already configured)
- [ ] Use a local firewall (ufw) to block external access
- [ ] Don't expose backend to network
- [ ] Use strong JOHNNY_API_TOKEN
- [ ] Monitor usage on NVIDIA/OpenRouter dashboards
- [ ] Set spending limits if available
- [ ] Consider VPN/firewall rules

## 6) ADDITIONAL HARDENING
- [ ] Review browser history/fetches
- [ ] Clear `.johnny/tasks/` if contains sensitive data
- [ ] Audit logs regularly
- [ ] Keep dependencies updated
- [ ] Use separate API keys per project with limits

## QUICK CHECKLIST
- [ ] Keys rotated
- [ ] Secrets removed from git
- [ ] .env not tracked
- [ ] Token auth enabled
- [ ] Rate limiting enabled
- [ ] Firewall configured
