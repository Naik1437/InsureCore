#!/usr/bin/env python3
"""Reject edits to applied migrations; schema changes must be additive."""
import re
import subprocess
import sys


def main(base: str) -> int:
    changed = subprocess.run(
        ["git", "diff", "--name-status", f"{base}...HEAD", "--", "db/"],
        check=True, capture_output=True, text=True,
    ).stdout.splitlines()
    errors = []
    for line in changed:
        status, path = line.split("\t", 1)
        filename = path.rsplit("/", 1)[-1]
        if status != "A":
            errors.append(f"{status} {path}: applied migrations are immutable; add a new migration")
        elif not re.fullmatch(r"\d{3}(?:_[a-z0-9_]+)?\.sql", filename):
            errors.append(f"A {path}: migration filename must use NNN_name.sql")
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    print(f"Migration policy passed ({len(changed)} additive migration change(s)).")
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("usage: check_migrations.py BASE_REF")
    raise SystemExit(main(sys.argv[1]))
