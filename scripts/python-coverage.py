"""Run the stdlib engine tests and print line coverage without extra packages."""
import argparse
import sys
import trace
import unittest
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "python"))
parser = argparse.ArgumentParser()
parser.add_argument("--coverdir", default=str(root / "coverage-python"))
args = parser.parse_args()

def run_tests():
    import test_engine
    suite = unittest.defaultTestLoader.loadTestsFromModule(test_engine)
    return unittest.TextTestRunner(verbosity=1).run(suite).wasSuccessful()

tracer = trace.Trace(count=True, trace=False, ignoredirs=[sys.prefix])
passed = tracer.runfunc(run_tests)
tracer.results().write_results(summary=True, coverdir=args.coverdir)
raise SystemExit(0 if passed else 1)
