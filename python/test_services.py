from fastapi.testclient import TestClient

from premium import app as rating
from analytics import app as analytics

def test_premium_and_rule_version():
    client = TestClient(rating)
    payload = dict(value="100000.25", deductible="500", rate="0.025", risk="elevated", version="2026.1")
    assert client.post("/rate", json=payload).json()["premium"] == "3375.01"
    assert client.post("/rate", json={**payload, "version": "unknown"}).status_code == 422
    assert client.post("/rate", json={**payload, "value": "500"}).status_code == 422
    newer = client.post("/rate", json={**payload, "version": "2026.2"}).json()
    assert newer["version"] == "2026.2" and newer["multiplier"] == "1.40"
    assert newer["premium"] == "3500.01"

def test_expiry_exclusion_and_exact_payable():
    client = TestClient(rating)
    payload = dict(starts_on="2020-01-01", ends_on="2020-12-31", incident_on="2020-12-31",
                   coverage=["fire"], exclusions=["war"], peril="fire", amount="5000.20",
                   limit="4000.10", deductible="500.01", version="2026.1")
    assert client.post("/eligibility", json=payload).json()["payable"] == "3500.09"
    assert client.post("/eligibility", json={**payload, "incident_on": "2021-01-01"}).status_code == 422
    assert client.post("/eligibility", json={**payload, "peril": "war"}).status_code == 422
    assert client.post("/eligibility", json={**payload, "peril": "wear", "exclusions": []}).status_code == 422
    assert client.post("/eligibility", json={**payload, "version": "2099.1"}).status_code == 422

def test_analytics():
    client = TestClient(analytics)
    item = dict(status="settled", amount="100000.00", created_at="2025-01-01T00:00:00Z",
                reviewed_at="2025-01-01T03:30:00Z")
    assert client.post("/summary", json={"claims":[item]}).json() == {
        "volumes":{"settled":1}, "total":1, "average_review_hours":3.5,
        "high_value_count":1, "high_value_threshold":"100000.00"}
    assert client.post("/summary", json={"claims":[{**item,"status":"???"}]}).status_code == 422
