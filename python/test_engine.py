from decimal import Decimal
from time import perf_counter
from unittest import TestCase, main

from engine import payable, premium

class EngineTest(TestCase):
    def test_standard(self):
        self.assertEqual(premium(Decimal("100000"), Decimal("0.025"), "standard")[0], Decimal("2500.00"))

    def test_elevated_rounding(self):
        self.assertEqual(premium(Decimal("100000.25"), Decimal("0.025"), "elevated")[0], Decimal("3375.01"))

    def test_coverage_cap_and_deductible(self):
        self.assertEqual(payable(Decimal("5000.20"), Decimal("4000.10"), Decimal("500.01")), Decimal("3500.09"))

    def test_below_deductible(self):
        self.assertEqual(payable(Decimal("99.99"), Decimal("1000"), Decimal("100")), Decimal("0.00"))

    def test_rounding_correctness_batch(self):
        start = perf_counter()
        value, rate = Decimal("100000.25"), Decimal("0.025")
        for _ in range(10000):
            self.assertEqual(premium(value, rate, "elevated")[0], Decimal("3375.01"))
        print(f"10,000 Decimal rating calculations with assertions: {perf_counter() - start:.4f}s")

if __name__ == "__main__":
    main()
