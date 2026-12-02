from collections import Counter
from decimal import Decimal
from datetime import timedelta
from typing import Literal

from fastapi import FastAPI
from pydantic import AwareDatetime, BaseModel, Field

app = FastAPI(title="InsureCore Claims Analytics")

class Claim(BaseModel):
    status: Literal["submitted", "review", "approved", "rejected", "appealed", "settled"]
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    created_at: AwareDatetime
    reviewed_at: AwareDatetime | None = None

class Claims(BaseModel):
    claims: list[Claim] = Field(max_length=5000)

@app.get("/health")
@app.get("/ready")
def health():
    return {"status": "ok"}

@app.post("/summary")
def summary(data: Claims):
    counts = Counter(claim.status for claim in data.claims)
    review_durations = [claim.reviewed_at - claim.created_at
                        for claim in data.claims if claim.reviewed_at and claim.reviewed_at >= claim.created_at]
    timings = [duration.total_seconds() / 3600
               for duration in review_durations]
    high_value_count = sum(claim.amount >= Decimal("100000.00") for claim in data.claims)
    long_review_count = sum(duration > timedelta(hours=72) for duration in review_durations)
    high_value_share = (Decimal(high_value_count) * 100 / len(data.claims)).quantize(Decimal("0.01")) if data.claims else Decimal("0.00")
    open_claim_count = sum(count for status, count in counts.items() if status in {"submitted", "review", "appealed"})
    return {"volumes": dict(counts), "total": len(data.claims),
            "average_review_hours": round(sum(timings) / len(timings), 2) if timings else None,
            "high_value_count": high_value_count,
            "high_value_threshold": "100000.00",
            "anomaly_indicators": {"high_value_claim_count": high_value_count,
                                   "reviews_over_72_hours": long_review_count},
            "risk_report": {"high_value_share_percent": str(high_value_share),
                            "open_claim_count": open_claim_count,
                            "long_review_count": long_review_count}}
