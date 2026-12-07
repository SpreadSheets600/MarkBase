import sys
import types

sys.modules["js"] = types.ModuleType("js")
ffi = types.ModuleType("pyodide.ffi")
ffi.to_js = lambda v, **_: v
sys.modules["pyodide"] = types.ModuleType("pyodide")
sys.modules["pyodide.ffi"] = ffi
sys.path.insert(0, "api/src")

from sync import canonical, normal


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


def test_normal_matches_how_browsers_store_urls():
    assert normal("https://News.YCombinator.com") == "https://news.ycombinator.com/"
    assert normal("HTTP://a.dev:80/x?q=1#h") == "http://a.dev/x?q=1#h"
    assert normal("https://a.dev:8443") == "https://a.dev:8443/"
    assert normal("javascript:alert(1)") == "javascript:alert(1)"
