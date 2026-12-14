"""ChipNote event study. Usage: python panic.py INPUT_DIR [OUTPUT_JS]."""
import json
from pathlib import Path
import sys

import pandas as pd

END = pd.Timestamp("2026-12-11")
START = pd.Timestamp("2011-01-01")
TV = ["2018-12-21", "2020-03-20", "2022-06-17", "2025-04-04"]
US = {"DJI": "124603", "SPX": "13874A", "NDX": "209742"}
KR = ("005930", "000660")
# Conservative masks around delays, including catch-up periods.
MASK = [("2013-10-01", "2013-11-10"), ("2018-12-22", "2019-03-15"),
        ("2023-01-31", "2023-03-31"), ("2025-10-01", "2026-01-15")]


def day(t):
    return t.date().isoformat()


def rnd(x):
    return None if pd.isna(x) else round(float(x), 4)


def load(root, name):
    frame = pd.read_csv(root / (name + ".csv"), index_col="date", parse_dates=True)
    assert frame.index.is_monotonic_increasing and frame.index.is_unique
    return frame.loc[:END]


def korean(root):
    frames = {}
    for code in KR:
        raw = load(root, code + "-flow")
        if code == "005930":  # original number of shares -> post-split units
            raw.loc[raw.index < "2018-05-04"] *= 50
        frames[code] = raw.reindex(load(root, "KOSPI").index)
    return frames


def tff(raw, code):
    f = raw[raw.cftc_contract_market_code == US[code]].copy()
    f.index = pd.to_datetime(f.report_date_as_yyyy_mm_dd)
    f = f.sort_index()
    assert f.index.is_unique
    long = f.asset_mgr_positions_long
    net = long - f.asset_mgr_positions_short
    data = pd.DataFrame({"long": long, "net": net, "ratio": 100 * net / f.open_interest_all})
    return data


def us_flow(f, friday):
    if any(a <= day(friday) <= b for a, b in MASK):
        return None
    past = f.loc[:friday - pd.Timedelta(days=10)]
    if len(past) < 5:
        return None
    end, start = past.index[-1], past.index[-5]
    if (friday - end).days > 16 or not 25 <= (end - start).days <= 31:
        return None
    delta = past.iloc[-1] - past.iloc[-5]
    if delta.isna().any():
        return None
    return dict(date=day(end), start=day(start), long=int(delta.long), net=int(delta.net),
                ratio=rnd(delta.ratio), ok=bool(delta.long > 0 and delta.net > 0))


def kr_flow(frames, code, date):
    flows = {}
    for ticker in (KR if code == "KOSPI" else [code]):
        frame = frames[ticker]
        window = frame.loc[frame.index < date].tail(20)
        if len(window) < 20 or window.isna().any().any():
            return None
        flows[ticker] = {k + str(n): int(window[k].tail(n).sum())
                         for k in ("foreign", "institution") for n in (5, 20)}
    return dict(date=day(window.index[-1]), start=day(window.index[0]), stocks=flows,
                ok=all(min(v["foreign20"], v["institution20"]) > 0 for v in flows.values()))


def weekly(price, threshold=10):
    frame = pd.DataFrame({"price": price, "date": price.index}).resample("W-FRI").last()
    frame["ret"] = 100 * (frame.price / frame.price.shift(13) - 1)
    frame["hit"] = frame.price <= (1 - threshold / 100) * frame.price.shift(13)
    frame["first"] = frame.hit & frame.hit.shift(1).rolling(13).max().eq(0)
    frame["turn"] = frame.price > frame.price.shift(1).rolling(2).max()
    return frame


def outcome(price, date, path=False):
    # Only this function looks forward. Missing horizons stay null.
    future = price.loc[date:].iloc[:64]
    returns = 100 * (future / future.iloc[0] - 1)
    low = int(returns.argmin())
    done = len(returns) == 64
    result = {f"r{n}": rnd(returns.iloc[n]) if len(returns) > n else None
              for n in (5, 21, 63)}
    result.update(low=rnd(returns.min()) if done else None,
                  gap=(future.index[low] - date).days if done else None,
                  bottom=day(future.index[low]) if done else None)
    if path:
        result["path"] = [[i, rnd(returns.iloc[i])] for i in
                          sorted({0, low, len(returns)-1, *range(5, len(returns), 5)})]
    return result


def summary(rows):
    out = []
    for kind in ("all", "yes", "no", "missing"):
        group = [r for r in rows if kind == "all" or
                 kind == ("missing" if r["ok"] is None else "yes" if r["ok"] else "no")]
        valid = [r for r in group if r["r63"] is not None]
        out.append(dict(group=kind, seen=len(group), n=len(valid),
                        win=sum(r["r63"] > 0 for r in valid),
                        near=sum(r["gap"] <= 7 for r in valid),
                        median=rnd(pd.Series([r["r63"] for r in valid], dtype=float).median()),
                        worst=min((r["low"] for r in valid), default=None)))
    return out


def institution(r):
    if not r["flow"]:
        return None
    return all(v["institution20"] > 0 for v in r["flow"]["stocks"].values())


def study(code, price, flows, benchmark=None):
    w = weekly(price)
    assert price.index[-1] == END and (price > 0).all()
    eligible = w.loc[START:END].dropna()
    def event(t, detail=True):
        s = w.loc[t]
        f = us_flow(flows, t) if code in US else kr_flow(flows, code, s.date)
        r = dict(date=day(s.date), ret=rnd(s.ret), turn=bool(s.turn),
                 ok=f["ok"] if f else None, first=bool(s["first"]))
        if detail:
            r["flow"] = f
        r.update(outcome(price, s.date, detail))
        if detail and benchmark is not None and r["r63"] is not None:
            end = price.loc[s.date:].index[63]
            r["market"] = rnd((benchmark.at[end] / benchmark.at[s.date] - 1) * 100)
        return r

    dates = eligible.index[eligible["first"]]
    episodes = [event(t) for t in dates]
    # Four-week landmark. Both comparison groups start at the same delay.
    later = []
    for t in dates:
        shifted = t + pd.Timedelta(weeks=4)
        if shifted in eligible.index:
            later.append(dict(origin=day(w.at[t, "date"]), **event(shifted)))
    checks, sensitivity, older = {}, [], []
    for level in (8, 10, 12):
        trial = weekly(price, level).loc[START:END].dropna()
        checks[str(level)] = summary([event(t, False) for t in trial.index[trial["first"]]])
        if code in KR:
            for wait in (3, 4, 5):
                rows = []
                for t in trial.index[trial["first"]]:
                    u = t + pd.Timedelta(weeks=wait)
                    if u in eligible.index:
                        obs = event(u)
                        rows.append(dict(obs, ok=institution(obs)))
                pos, neg = summary(rows)[1:3]
                sensitivity.append([level, wait, pos["win"], pos["n"], pos["median"],
                                    neg["win"], neg["n"], neg["median"]])
    if code in KR:
        # Separate earlier period. Censor outcomes after 2010-12-31.
        early = w.loc["2004":"2010"].dropna()
        for t in early.index[early["first"]]:
            u = t + pd.Timedelta(weeks=4)
            if u in early.index:
                row = event(u)
                row.update(outcome(price.loc[:"2010"], w.at[u, "date"], True))
                if row["r63"] is None:
                    row.pop("market", None)
                older.append(dict(row, origin=day(w.at[t, "date"])))
    current = event(END)
    current["hit"] = bool(w.at[END, "hit"])
    baseline = (price.shift(-63) / price - 1).reindex(eligible.date).dropna() * 100
    ref = dict(n=len(baseline), win=int((baseline > 0).sum()), median=rnd(baseline.median()))
    return dict(older=older, sensitivity=sensitivity, base=ref, now=current,
                events=episodes, stats=summary(episodes), later=later,
                laterStats=summary(later), checks=checks,
                tv=[event(pd.Timestamp(t)) for t in TV] if code == "DJI" else [])


def macro(root):
    result = {}
    for code in ["DGS10", "GOLD", "WTI"]:
        values = load(root, code).close.dropna()
        last = values.index[-1]
        base = values.loc[:last - pd.Timedelta(weeks=4)]
        change = (values.iloc[-1] - base.iloc[-1]) * 100 if code == "DGS10" else (
            values.iloc[-1] / base.iloc[-1] - 1) * 100
        result[code] = dict(date=day(last), start=day(base.index[-1]),
                            value=rnd(values.iloc[-1]), change=rnd(change))
    return result


def build(root):
    korea = korean(root)
    raw = pd.read_csv(root / "tff.csv", dtype={"cftc_contract_market_code": str})
    assets = {}
    for ticker in ("KOSPI", *KR, *US):
        f = tff(raw, ticker) if ticker in US else korea
        benchmark = load(root, "KOSPI").close if ticker in KR else None
        assets[ticker] = study(ticker, load(root, ticker).close, f, benchmark)
    return dict(asof=day(END), macro=macro(root), assets=assets)


if __name__ == "__main__":
    dest = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parents[1] / "panic-data.js"
    result = build(Path(sys.argv[1]))
    dest.write_text("window.PANIC_DATA=" + json.dumps(result, separators=(",", ":"), allow_nan=False)
                    + ";\n", encoding="utf-8")
    for symbol, a in result["assets"].items():
        print(symbol, a["now"]["ret"], a["now"]["flow"])
        print([(s["group"], s["seen"], s["n"], s["win"], s["near"], s["median"], s["worst"])
               for s in a["stats"]])
