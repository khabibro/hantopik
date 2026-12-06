#!/usr/bin/env python3
"""Content check (P1.1 placeholder).

P1.1 only verifies that every YAML/JSON file under content/ is readable text.
P2.1 replaces this with schema validation, id uniqueness, error_map link
integrity, rights_class and review-field checks, and model-answer counts.
"""

from __future__ import annotations

import sys
from pathlib import Path


def main(root: str) -> int:
    base = Path(root)
    if not base.is_dir():
        print(f"content-check: '{root}' is not a directory", file=sys.stderr)
        return 1
    files = [p for p in base.rglob("*") if p.suffix in {".yaml", ".yml", ".json"}]
    errors = 0
    for path in files:
        try:
            path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            print(f"content-check: {path} is not valid UTF-8", file=sys.stderr)
            errors += 1
    print(f"content-check: {len(files)} file(s) scanned, {errors} error(s)")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "content"))
