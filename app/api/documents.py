from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.claims import get_owned_claim
from app.api.deps import get_current_user
from app.db.models import Claim, ClaimDocument, User
from app.db.session import get_db
from app.services.file_storage import delete_file, get_path

router = APIRouter(prefix="/api", tags=["documents"])


def _owned_document(db: Session, doc_id: int, user: User) -> ClaimDocument:
    doc = db.scalar(
        select(ClaimDocument)
        .join(Claim, ClaimDocument.claim_pk == Claim.id)
        .where(ClaimDocument.id == doc_id, Claim.user_id == user.id)
    )
    if doc is None:
        raise HTTPException(404, "Document not found")   # 404 even if it exists for someone else
    return doc


@router.get("/claims/{claim_id}/documents")
def list_documents(claim_id: str, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    claim = get_owned_claim(claim_id, db, user)
    return [
        {"id": d.id, "filename": d.filename, "file_size": d.file_size,
         "page_count": d.page_count, "sha256": d.sha256, "uploaded_at": d.uploaded_at}
        for d in claim.documents
    ]


@router.get("/documents/{doc_id}/download")
def download_document(doc_id: int, inline: bool = False,
                      db: Session = Depends(get_db),
                      user: User = Depends(get_current_user)):
    doc = _owned_document(db, doc_id, user)
    try:
        path = get_path(doc.storage_path)
    except ValueError:
        raise HTTPException(404, "Document not found")
    if not path.is_file():
        raise HTTPException(404, "File is missing from storage")
    return FileResponse(
        path,
        media_type="application/pdf",
        filename=doc.filename,
        content_disposition_type="inline" if inline else "attachment",
    )


@router.delete("/documents/{doc_id}", status_code=204)
def delete_document(doc_id: int, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    doc = _owned_document(db, doc_id, user)
    path = doc.storage_path
    db.delete(doc)
    db.commit()              # row first: a leftover file is harmless, a dangling row isn't
    delete_file(path)
    return Response(status_code=204)