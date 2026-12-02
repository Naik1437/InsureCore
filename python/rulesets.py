import json
import os
from decimal import Decimal
from pathlib import Path

RULES_PATH = Path(os.environ.get("INSURANCE_RULES_FILE", Path(__file__).with_name("rulesets.json")))
with RULES_PATH.open(encoding="utf-8") as source:
    _configuration = json.load(source)

def get_rules(version: str) -> dict:
    rules = _configuration["versions"].get(version)
    if rules is None:
        raise ValueError(f"Unsupported insurance rule version: {version}")
    return rules

def multiplier(version: str, risk: str) -> Decimal:
    return Decimal(get_rules(version)["risk_multipliers"][risk])
