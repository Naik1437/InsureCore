from decimal import Decimal, ROUND_HALF_UP

RATE_MULTIPLIERS = {"standard": Decimal("1"), "elevated": Decimal("1.35")}

def cents(amount: Decimal) -> Decimal:
    return amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

def premium(value: Decimal, rate: Decimal, risk: str) -> tuple[Decimal, Decimal]:
    multiplier = RATE_MULTIPLIERS[risk]
    return cents(value * rate * multiplier), multiplier

def payable(amount: Decimal, limit: Decimal, deductible: Decimal) -> Decimal:
    return cents(max(Decimal(0), min(amount, limit) - deductible))
