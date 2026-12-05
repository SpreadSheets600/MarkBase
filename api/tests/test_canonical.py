import sys
import types

# sync.py imports Pyodide-only modules; stub them to test the pure helpers.
sys.modules["js"] = types.ModuleType("js")
ffi = types.ModuleType("pyodide.ffi")
ffi.to_js = lambda v, **_: v
sys.modules["pyodide"] = types.ModuleType("pyodide")
sys.modules["pyodide.ffi"] = ffi
sys.path.insert(0, "api/src")

from sync import canonical


def test_strips_tracking_and_fragment():
    assert (
        canonical("https://x.com/a/status/1?s=20&t=abc&utm_source=x#top")
        == "https://x.com/a/status/1"
    )


def test_keeps_meaningful_params():
    assert (
        canonical("https://youtube.com/watch?v=abc&si=zz")
        == "https://youtube.com/watch?v=abc"
    )
