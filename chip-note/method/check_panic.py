"""Verify published results with Python's standard library. Optionally recalculate from CSV."""
import json
from datetime import date
from pathlib import Path
from statistics import median
import sys

JS = Path(__file__).resolve().parents[1] / "panic-data.js"
report = json.loads(JS.read_text(encoding="utf-8").removeprefix("window.PANIC_DATA=").strip().removesuffix(";"))
assets = report["assets"]


def sub(d1, d2):
    return (date.fromisoformat(d1) - date.fromisoformat(d2)).days


def check_groups(rows, stats):
    groups = [rows, *[[r for r in rows if r["ok"] is value] for value in (True, False, None)]]
    for group, stat in zip(groups, stats, strict=True):
        valid = [r for r in group if r["r63"] is not None]
        assert len(group) == stat["seen"] and len(valid) == stat["n"]
        assert sum(r["r63"] > 0 for r in valid) == stat["win"]
        assert sum(r["gap"] <= 7 for r in valid) == stat["near"]
        if valid:
            assert abs(median(r["r63"] for r in valid) - stat["median"]) < .0001
            assert min(r["low"] for r in valid) == stat["worst"]


for sym, a in assets.items():
    check_groups(a["events"], a["stats"])
    check_groups(a["later"], a["laterStats"])
    assert all(r["first"] and r["ret"] <= -10 for r in a["events"])
    assert a["checks"]["10"] == a["stats"]
    assert a["now"]["date"] == report["asof"]
    for r in [a["now"], *a["events"], *a["later"], *a["tv"], *a["older"]]:
        if "origin" in r:
            assert 21 < sub(r["date"], r["origin"]) < 35
        if r["r63"] is not None:
            assert r["gap"] == sub(r["bottom"], r["date"])
            assert r["path"][-1] == [63, r["r63"]]
            assert r["low"] == min(point[1] for point in r["path"]) <= 0
        flow = r["flow"]
        if flow is None:
            assert r["ok"] is None
        elif "stocks" in flow:
            assert sub(r["date"], flow["date"]) > 0
            assert all(v["institution20"] > 0 and v["foreign20"] > 0
                       for v in flow["stocks"].values()) == r["ok"]
        else:
            assert sub(r["date"], flow["date"]) >= 7  # allow market holidays
            assert (flow["long"] > 0 and flow["net"] > 0) == r["ok"]
dow = assets["DJI"]["tv"]
assert sum(r["gap"] <= 7 for r in dow) == 4 and sum(r["ok"] for r in dow) == 2
assert sum(r["first"] for r in dow) == 3
assert any(r["date"] == "2020-03-13" and r["low"] < -19 for r in assets["DJI"]["events"])
for sym, expected in [("000660", [(6, 6), (2, 11), (3, 4), (1, 4)]),
                      ("005930", [(3, 5), (7, 11), (1, 2), (2, 3)])]:
    groups = []
    for era in ("later", "older"):
        for sign in (True, False):
            group = [r for r in assets[sym][era] if r["flow"] and r["r63"] is not None and
                     (r["flow"]["stocks"][sym]["institution20"] > 0) == sign]
            groups.append((sum(r["r63"] > 0 for r in group), len(group)))
            if sym == "000660" and sign:
                assert all(r["r63"] > r["market"] for r in group)
    assert groups == expected

if len(sys.argv) == 2:
    import panic
    import pandas as pd
    source = Path(sys.argv[1])
    assert report == panic.build(source)
    # A new observation on the signal day cannot change the Korean prior-day flow.
    f = panic.korean(source)
    t = pd.Timestamp("2026-09-04")
    before = panic.kr_flow(f, "000660", t)
    f["000660"].loc[t:, "institution"] = 10**10
    assert panic.kr_flow(f, "000660", t) == before
    for ticker, flow in f.items():
        assert not flow.loc["2005":].isna().any().any(), ticker
    # Count the first of consecutive declines, including the exact boundary.
    series = pd.Series([100] * 30 + [90, 85, 80], index=pd.date_range("2000-01-07", periods=33, freq="W-FRI"))
    assert panic.weekly(series)["first"].tail(3).tolist() == [True, False, False]
    assert panic.outcome(series, series.index[0])["r63"] is None
print("OK — six assets, event paths, publication lags and split samples")
