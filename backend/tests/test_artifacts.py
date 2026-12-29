import ast
import json
import subprocess
import sys
from pathlib import Path


def test_generated_package_is_clean_and_imports_without_backend_on_path() -> None:
    root = Path(__file__).resolve().parents[2]
    generated = root / "cloud-functions"
    generated.mkdir(exist_ok=True)
    (generated / "stale.txt").write_text("test-stale-artifact", encoding="utf-8")
    subprocess.run(["node", str(root / "scripts/prepare-edgeone.mjs")], cwd=root, check=True)
    assert not (generated / "stale.txt").exists()
    assert not list(generated.rglob(".env*"))
    assert not list(generated.rglob("tests"))
    entries = []
    for file in generated.rglob("*.py"):
        tree = ast.parse(file.read_text(encoding="utf-8"), feature_version=(3, 10))
        if any(
            isinstance(node, ast.Call)
            and isinstance(node.func, ast.Name)
            and node.func.id == "FastAPI"
            for node in ast.walk(tree)
        ):
            entries.append(file.relative_to(generated).as_posix())
    assert entries == ["api/index.py"]
    code = (
        "import sys, json, importlib.util; "
        f"sys.path.insert(0, {str(generated)!r}); "
        f"spec = importlib.util.spec_from_file_location('api_index', {str(generated / 'api/index.py')!r}); "
        "module = importlib.util.module_from_spec(spec); "
        "sys.modules['api_index'] = module; spec.loader.exec_module(module); "
        "from fastapi.testclient import TestClient; "
        "response = TestClient(module.app).get('/health'); "
        "print(json.dumps({'status': response.status_code, 'body': response.json()}))"
    )
    result = subprocess.run(
        [sys.executable, "-I", "-c", code],
        cwd=root,
        capture_output=True,
        text=True,
        encoding="utf-8",
        timeout=30,
    )
    assert result.returncode == 0, result.stderr
    assert json.loads(result.stdout.strip().splitlines()[-1]) == {
        "status": 200,
        "body": {"status": "ok", "service": "fitnessbot-api"},
    }
