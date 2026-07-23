from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from backend.app.db.session import get_db
from backend.app.core.deps import get_current_user, require_permission
from .models import SifenSubmissionQueue

router = APIRouter()

@router.get("/queue", dependencies=[Depends(require_permission("can_view_financial_reports"))])
def get_sifen_queue(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    items = db.query(SifenSubmissionQueue).filter(SifenSubmissionQueue.tenant_id == current_user.tenant_id).order_by(SifenSubmissionQueue.created_at.desc()).all()
    return [{"id": str(i.id), "order_id": str(i.order_id), "status": i.status, "attempts": i.attempts, "last_error": i.last_error} for i in items]