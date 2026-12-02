from decimal import Decimal, ROUND_HALF_UP
from rulesets import multiplier

def cents(amount: Decimal) -> Decimal:
    return amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

def premium(value: Decimal, rate: Decimal, risk: str, version: str = "2026.1") -> tuple[Decimal, Decimal]:
    risk_multiplier = multiplier(version, risk)
    return cents(value * rate * risk_multiplier), risk_multiplier

def payable(amount: Decimal, limit: Decimal, deductible: Decimal) -> Decimal:
    return cents(max(Decimal(0), min(amount, limit) - deductible))
