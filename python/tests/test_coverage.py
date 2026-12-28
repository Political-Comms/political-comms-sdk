"""Every operationId in the public API description has a wrapping method.

The description lives in a sibling checkout; this repo is often cloned alone, so the
test skips when the file is absent.
"""

import ast
import json
import re
from pathlib import Path

import pytest

import political_comms._client as client_module

REPO_ROOT = Path(__file__).resolve().parents[2]
SPEC = REPO_ROOT.parent / "political-comms-app/apps/api/public-api/openapi.json"
VERBS = {"get", "post", "put", "patch", "delete"}

# operationIds deliberately not wrapped, each with a comment saying why.
NOT_WRAPPED: set[str] = set()


def _template(path):
    return re.sub(r"\{[^}]*\}", "{}", path)


def _path_of(node):
    if isinstance(node, ast.Constant):
        return node.value
    if isinstance(node, ast.JoinedStr):
        return "".join(p.value if isinstance(p, ast.Constant) else "{}" for p in node.values)
    return None


def _requests_made():
    """(VERB, path template) of every literal request the client's source sends."""
    tree = ast.parse(Path(client_module.__file__).read_text(encoding="utf-8"))
    made = set()
    for node in ast.walk(tree):
        if (
            isinstance(node, ast.Call)
            and isinstance(node.func, ast.Attribute)
            and node.func.attr in ("_request", "_send")
            and len(node.args) >= 2
            and isinstance(node.args[0], ast.Constant)
        ):
            made.add((node.args[0].value, _template(_path_of(node.args[1]) or "")))
    return made


@pytest.mark.skipif(not SPEC.exists(), reason=f"API description not found at {SPEC}")
def test_every_operation_has_a_method():
    paths = json.loads(SPEC.read_text(encoding="utf-8"))["paths"]
    made = _requests_made()
    missing = [
        f"{op['operationId']} ({verb.upper()} {path})"
        for path, item in paths.items()
        for verb, op in item.items()
        if verb in VERBS
        and op["operationId"] not in NOT_WRAPPED
        and (verb.upper(), _template(path)) not in made
    ]
    assert not missing, "operations with no wrapping method:\n" + "\n".join(missing)
