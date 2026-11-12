import hashlib
import os
import re
import uuid
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

STORAGE_DIR = Path(os.getenv("STORAGE_DIR", "storage")).resolve()


def init_storage() -> None:
    STORAGE_DIR.mkdir(parents=True, exist_ok=True)


def _safe_path(relative: str) -> Path:
    """Resolve a stored relative path and make sure it stays inside STORAGE_DIR."""
    path = (STORAGE_DIR / relative).resolve()
    if not path.is_relative_to(STORAGE_DIR):
        raise ValueError("Invalid storage path")
    return path


def clean_filename(name: str | None) -> str:
    """For display/metadata only. Never used as a path on disk."""
    name = (name or "upload.pdf").replace("\\", "/").split("/")[-1]
    name = re.sub(r"[^A-Za-z0-9._ -]", "_", name)[:200]
    return name or "upload.pdf"


def save_pdf(data: bytes, user_id: int) -> dict:
    stored_name = f"{uuid.uuid4().hex}.pdf"
    relative = f"{user_id}/{stored_name}"
    path = _safe_path(relative)
    path.parent.mkdir(parents=True, exist_ok=True)

    tmp = path.with_suffix(".tmp")      # write then rename = no half-written files
    tmp.write_bytes(data)
    os.replace(tmp, path)

    return {
        "stored_name": stored_name,
        "storage_path": relative,
        "file_size": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
    }


def get_path(relative: str) -> Path:
    return _safe_path(relative)


def delete_file(relative: str) -> None:
    try:
        _safe_path(relative).unlink(missing_ok=True)
    except ValueError:
        pass