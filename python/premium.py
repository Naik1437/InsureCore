from datetime import date
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field, model_validator
from engine import premium, payable
from rulesets import get_rules

app = FastAPI(title="InsureCore Rating")
Money = Annotated[Decimal, Field(ge=0, max_digits=14, decimal_places=2)]
def supported_version(version: str) -> str:
    get_rules(version)
    return version

class Rating(BaseModel):
    value: Money
    deductible: Money
    rate: Decimal = Field(gt=0, le=1)
    risk: Literal["standard", "elevated"]
    version: str

    @model_validator(mode="after")
    def check_version(self):
        supported_version(self.version)
        return self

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
    version: str

    @model_validator(mode="after")
    def check_version(self):
        supported_version(self.version)
        return self

@app.get("/health")
@app.get("/ready")
def health():
    return {"status": "ok"}

@app.post("/rate")
def rate(data: Rating):
    result, multiplier = premium(data.value, data.rate, data.risk, data.version)
    if not result:
        raise HTTPException(422, "Premium must be positive")
    return {"premium": str(result), "version": data.version, "multiplier": str(multiplier)}

@app.post("/eligibility")
def eligibility(data: Eligibility):
    if not data.starts_on <= data.incident_on <= data.ends_on or data.incident_on > date.today():
        raise HTTPException(422, "Incident date is outside the eligible policy period")
    if data.peril in data.exclusions or data.peril in get_rules(data.version)["excluded_perils"] or data.peril not in data.coverage:
        raise HTTPException(422, "The incident cause is excluded or uncovered")
    result = payable(data.amount, data.limit, data.deductible)
    if not result:
        raise HTTPException(422, "Claim amount does not exceed the deductible")
    return {"payable": str(result), "version": data.version}
