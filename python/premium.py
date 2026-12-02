from datetime import date
from decimal import Decimal
from typing import Literal, Annotated

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field, model_validator
from engine import premium, payable

app = FastAPI(title="InsureCore Rating")
Money = Annotated[Decimal, Field(ge=0, max_digits=14, decimal_places=2)]
RULE_VERSION = "2026.1"

class Rating(BaseModel):
    value: Money
    deductible: Money
    rate: Decimal = Field(gt=0, le=1)
    risk: Literal["standard", "elevated"]
    version: Literal["2026.1"]

    @model_validator(mode="after")
    def check_limits(self):
        if self.value <= self.deductible:
            raise ValueError("Sum insured must exceed the deductible")
        return self

class Eligibility(BaseModel):
    starts_on: date
    ends_on: date
    incident_on: date
    peril: str
    coverage: list[str]
    exclusions: list[str]
    amount: Money
    limit: Money
    deductible: Money
    version: Literal["2026.1"]

@app.get("/health")
@app.get("/ready")
def health():
    return {"status": "ok"}

@app.post("/rate")
def rate(data: Rating):
    result, multiplier = premium(data.value, data.rate, data.risk)
    if not result:
        raise HTTPException(422, "Premium must be positive")
    return {"premium": str(result), "version": data.version, "multiplier": str(multiplier)}

@app.post("/eligibility")
def eligibility(data: Eligibility):
    if not data.starts_on <= data.incident_on <= data.ends_on or data.incident_on > date.today():
        raise HTTPException(422, "Incident date is outside the eligible policy period")
    if data.peril in data.exclusions or data.peril not in data.coverage:
        raise HTTPException(422, "The incident cause is excluded or uncovered")
    result = payable(data.amount, data.limit, data.deductible)
    if not result:
        raise HTTPException(422, "Claim amount does not exceed the deductible")
    return {"payable": str(result), "version": data.version}
