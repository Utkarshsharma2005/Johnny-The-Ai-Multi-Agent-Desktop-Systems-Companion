"""
credential_vault.py — Authenticated local encryption for API keys & provider config.

Security design:
  * Key derivation: PBKDF2-HMAC-SHA256 (300,000 iterations) combining a random
    32-byte per-installation salt (`.johnny/credentials/vault.salt`, mode 0600)
    with machine-bound entropy (/etc/machine-id or node UUID + user home).
  * Encryption: Encrypt-then-MAC using SHA-256 CTR-mode stream cipher (random
    16-byte nonce per write) + HMAC-SHA256 integrity tag over (version || nonce || ciphertext).
  * Storage: `.johnny/credentials/vault.enc` (mode 0600, gitignored).
  * Zero raw secrets ever logged or returned over HTTP.
"""

import base64
import hashlib
import hmac
import json
import os
import secrets
import uuid
from pathlib import Path
from typing import Dict, Optional

_VAULT_VERSION = b"JV1"
_PBKDF2_ITERS = 300_000


def _machine_secret() -> bytes:
    """Derive stable local machine-bound material so stolen vault files are useless off-host."""
    parts = [os.path.expanduser("~"), str(uuid.getnode())]
    machine_id_path = Path("/etc/machine-id")
    if machine_id_path.exists():
        try:
            parts.append(machine_id_path.read_text(encoding="utf-8").strip())
        except OSError:
            pass
    else:
        # Windows / macOS fallback
        parts.append(os.environ.get("COMPUTERNAME", os.environ.get("HOSTNAME", "johnny-host")))
    return "|".join(parts).encode("utf-8")


def _get_or_create_salt(cred_dir: Path) -> bytes:
    cred_dir.mkdir(parents=True, exist_ok=True)
    salt_path = cred_dir / "vault.salt"
    if salt_path.exists():
        raw = salt_path.read_bytes()
        if len(raw) >= 16:
            return raw
    salt = secrets.token_bytes(32)
    fd = os.open(salt_path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(salt)
    finally:
        try:
            os.chmod(salt_path, 0o600)
        except OSError:
            pass
    return salt


def _derive_keys(salt: bytes) -> tuple[bytes, bytes]:
    """Derive separate 32-byte encryption key and 32-byte MAC key."""
    master = hashlib.pbkdf2_hmac("sha256", _machine_secret(), salt, _PBKDF2_ITERS, dklen=64)
    return master[:32], master[32:]


def _keystream(enc_key: bytes, nonce: bytes, length: int) -> bytes:
    out = bytearray()
    counter = 0
    while len(out) < length:
        block = hashlib.sha256(enc_key + nonce + counter.to_bytes(4, "big")).digest()
        out.extend(block)
        counter += 1
    return bytes(out[:length])


def encrypt_vault_payload(data: Dict[str, str], cred_dir: Path) -> Path:
    """Encrypt dict of credentials into `vault.enc` with mode 0600."""
    salt = _get_or_create_salt(cred_dir)
    enc_key, mac_key = _derive_keys(salt)

    plaintext = json.dumps(data, sort_keys=True).encode("utf-8")
    nonce = secrets.token_bytes(16)
    stream = _keystream(enc_key, nonce, len(plaintext))
    ciphertext = bytes(a ^ b for a, b in zip(plaintext, stream))

    header_and_ct = _VAULT_VERSION + nonce + ciphertext
    tag = hmac.new(mac_key, header_and_ct, hashlib.sha256).digest()
    blob = base64.b64encode(header_and_ct + tag)

    vault_path = cred_dir / "vault.enc"
    # Atomic write: write to a temp file first, then rename so a failed write
    # never corrupts the existing vault.
    import tempfile
    fd, tmp_path = tempfile.mkstemp(dir=cred_dir, prefix=".vault_tmp_")
    try:
        os.fchmod(fd, 0o600)
        with os.fdopen(fd, "wb") as f:
            f.write(blob)
        os.replace(tmp_path, vault_path)
        try:
            os.chmod(vault_path, 0o600)
        except OSError:
            pass
        return vault_path
    except Exception:
        try:
            os.unlink(tmp_path)
        except OSError:
            pass
        raise


def decrypt_vault_payload(cred_dir: Path) -> Optional[Dict[str, str]]:
    """Decrypt and authenticate `vault.enc`. Returns None if missing or tampered."""
    vault_path = cred_dir / "vault.enc"
    salt_path = cred_dir / "vault.salt"
    if not vault_path.exists() or not salt_path.exists():
        return None

    try:
        raw_blob = base64.b64decode(vault_path.read_bytes().strip())
        if len(raw_blob) < len(_VAULT_VERSION) + 16 + 32:
            return None
        version = raw_blob[:3]
        if version != _VAULT_VERSION:
            return None

        nonce = raw_blob[3:19]
        tag = raw_blob[-32:]
        ciphertext = raw_blob[19:-32]
        header_and_ct = raw_blob[:-32]

        salt = salt_path.read_bytes()
        enc_key, mac_key = _derive_keys(salt)
        expected_tag = hmac.new(mac_key, header_and_ct, hashlib.sha256).digest()
        if not hmac.compare_digest(tag, expected_tag):
            return None

        stream = _keystream(enc_key, nonce, len(ciphertext))
        plaintext = bytes(a ^ b for a, b in zip(ciphertext, stream))
        parsed = json.loads(plaintext.decode("utf-8"))
        if isinstance(parsed, dict):
            return {str(k): str(v) for k, v in parsed.items()}
    except Exception:
        return None
    return None
