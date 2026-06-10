import base64
import json
import re
import urllib.request
from io import StringIO
from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd


CH = "http://192.168.1.58:8123/"
TSF_STOCK_URL = "https://sc.macromicro.me/series/5926/cn-total-social-financing-stock-yoy"
OUT = Path(__file__).resolve().parents[1] / "macro_tsf_index_backtest_chart.png"


def ch_query(sql: str) -> pd.DataFrame:
    request = urllib.request.Request(
        CH,
        data=(sql + "\nFORMAT CSVWithNames").encode("utf-8"),
        method="POST",
    )
    request.add_header("Content-Type", "text/plain")
    text = urllib.request.urlopen(request, timeout=60).read().decode("utf-8")
    return pd.read_csv(StringIO(text))


def load_data() -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    sf = load_tsf_stock_yoy()
    idx = ch_query(
        """
        SELECT
          ts_code,
          toString(toStartOfMonth(trade_date)) AS month_date,
          argMax(close, trade_date) AS close_value
        FROM indicators.ods_tushare_index_daily
        WHERE ts_code IN ('000001.SH','000300.SH') AND close IS NOT NULL
        GROUP BY ts_code, month_date
        ORDER BY ts_code, month_date
        """
    )

    idx["month_date"] = pd.to_datetime(idx["month_date"])
    idx = idx.rename(columns={"close_value": "close"})

    rows = []
    for code, g in idx.groupby("ts_code"):
        g = g.sort_values("month_date").reset_index(drop=True)
        for horizon in [1, 3, 6, 12]:
            g[f"fwd_{horizon}m"] = g["close"].shift(-horizon) / g["close"] - 1
        base = g.copy()
        base["signal_month"] = base["month_date"] - pd.DateOffset(months=1)
        merged = base.merge(
            sf[["month_date", "sf_yoy"]],
            left_on="signal_month",
            right_on="month_date",
            how="inner",
            suffixes=("", "_sf"),
        )
        merged = merged.dropna(subset=["sf_yoy", "fwd_1m", "fwd_3m", "fwd_6m", "fwd_12m"]).sort_values("month_date")
        merged["sf_delta_3m"] = merged["sf_yoy"] - merged["sf_yoy"].shift(3)
        merged = merged.dropna(subset=["sf_delta_3m"])

        for factor in ["sf_yoy", "sf_delta_3m"]:
            for horizon in [1, 3, 6, 12]:
                rows.append(
                    {
                        "index": code,
                        "factor": factor,
                        "horizon": f"{horizon}m",
                        "corr": merged[factor].corr(merged[f"fwd_{horizon}m"]),
                        "spearman": merged[factor].corr(merged[f"fwd_{horizon}m"], method="spearman"),
                    }
                )

        for factor in ["sf_yoy", "sf_delta_3m"]:
            valid = merged.copy()
            valid["q"] = pd.qcut(valid[factor].rank(method="first"), 5, labels=False) + 1
            for horizon in [1, 3, 6, 12]:
                avg = valid.groupby("q")[f"fwd_{horizon}m"].mean() * 100
                hit = valid.groupby("q")[f"fwd_{horizon}m"].apply(lambda s: (s > 0).mean() * 100)
                rows.append(
                    {
                        "index": code,
                        "factor": factor,
                        "horizon": f"{horizon}m",
                        "q1_avg": avg.get(1),
                        "q5_avg": avg.get(5),
                        "q5_minus_q1": avg.get(5) - avg.get(1),
                        "q1_hit": hit.get(1),
                        "q5_hit": hit.get(5),
                    }
                )

    return sf, idx, pd.DataFrame(rows)


def load_tsf_stock_yoy() -> pd.DataFrame:
    request = urllib.request.Request(
        TSF_STOCK_URL,
        headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
            "Referer": "https://sc.macromicro.me/",
        },
    )
    html = urllib.request.urlopen(request, timeout=30).read().decode("utf-8")
    matches = re.findall(r'atob\("([A-Za-z0-9+/=]+)"\)', html)
    for encoded in matches:
        data = json.loads(base64.b64decode(encoded).decode("utf-8"))
        if isinstance(data, list) and data and isinstance(data[0], list) and len(data[0]) == 2:
            frame = pd.DataFrame(data, columns=["timestamp", "sf_yoy"])
            frame["month_date"] = pd.to_datetime(frame["timestamp"], unit="ms").dt.to_period("M").dt.to_timestamp()
            frame["month"] = frame["month_date"].dt.strftime("%Y-%m")
            return frame[["month", "month_date", "sf_yoy"]].sort_values("month_date")
    raise RuntimeError("TSF stock YoY data not found in MacroMicro page")


def set_fonts() -> None:
    plt.rcParams["font.sans-serif"] = [
        "Microsoft YaHei",
        "SimHei",
        "Arial Unicode MS",
        "DejaVu Sans",
    ]
    plt.rcParams["axes.unicode_minus"] = False


def plot() -> None:
    set_fonts()
    sf, idx, stats = load_data()

    sh = idx[idx["ts_code"] == "000001.SH"].copy()
    hs300 = idx[idx["ts_code"] == "000300.SH"].copy()
    for frame in [sh, hs300]:
        frame["norm"] = frame["close"] / frame["close"].iloc[0] * 100

    corr = stats[stats["factor"].isin(["sf_yoy", "sf_delta_3m"]) & stats["corr"].notna()].copy()
    corr["label"] = corr["factor"].map({"sf_yoy": "社融存量同比", "sf_delta_3m": "社融存量同比3月变化"})
    q = stats[stats["factor"].isin(["sf_yoy", "sf_delta_3m"]) & stats["q5_minus_q1"].notna()].copy()
    q["label"] = q["factor"].map({"sf_yoy": "社融存量同比", "sf_delta_3m": "社融存量同比3月变化"})

    fig = plt.figure(figsize=(16, 10), dpi=160)
    grid = fig.add_gridspec(2, 2, height_ratios=[1.1, 1], hspace=0.28, wspace=0.18)

    ax1 = fig.add_subplot(grid[0, :])
    ax1.plot(sh["month_date"], sh["norm"], label="上证综指 000001.SH，2005=100", color="#1f77b4", linewidth=1.8)
    ax1.plot(hs300["month_date"], hs300["norm"], label="沪深300 000300.SH，2005=100", color="#ff7f0e", linewidth=1.8)
    ax1.set_title("社融存量同比增速与大盘指数走势", fontsize=16, loc="left", pad=12)
    ax1.set_ylabel("指数归一化")
    ax1.grid(alpha=0.2)
    ax1.legend(loc="upper left", frameon=False)

    ax1b = ax1.twinx()
    ax1b.bar(sf["month_date"], sf["sf_yoy"], width=80, color="#9ca3af", alpha=0.32, label="社融存量同比增速")
    ax1b.axhline(0, color="#6b7280", linewidth=0.8, alpha=0.7)
    ax1b.set_ylabel("社融存量同比，%")
    ax1b.legend(loc="upper right", frameon=False)

    ax2 = fig.add_subplot(grid[1, 0])
    horizons = ["1m", "3m", "6m", "12m"]
    x = range(len(horizons))
    width = 0.18
    for i, (code, color) in enumerate([("000001.SH", "#1f77b4"), ("000300.SH", "#ff7f0e")]):
        sub = corr[(corr["index"] == code) & (corr["factor"] == "sf_yoy")].set_index("horizon").loc[horizons]
        ax2.bar([v + (i - 0.5) * width for v in x], sub["corr"], width=width, label=f"{code} Pearson", color=color, alpha=0.85)
    ax2.axhline(0, color="#374151", linewidth=0.8)
    ax2.set_xticks(list(x), horizons)
    ax2.set_ylim(-0.1, 0.45)
    ax2.set_title("社融存量同比 vs 未来指数收益相关性", fontsize=14, loc="left")
    ax2.set_ylabel("相关系数")
    ax2.grid(axis="y", alpha=0.2)
    ax2.legend(frameon=False, fontsize=9)
    ax2.text(0.02, 0.92, "关系主要集中在未来3-6个月，1个月弱，12个月不稳定。", transform=ax2.transAxes, fontsize=10, color="#4b5563")

    ax3 = fig.add_subplot(grid[1, 1])
    q_sf = q[q["factor"] == "sf_yoy"].copy()
    q_sf["index_name"] = q_sf["index"].map({"000001.SH": "上证综指", "000300.SH": "沪深300"})
    labels = [f"{row.index_name}\n{row.horizon}" for row in q_sf.itertuples()]
    bars = ax3.bar(labels, q_sf["q5_minus_q1"], color=["#1f77b4" if code == "000001.SH" else "#ff7f0e" for code in q_sf["index"]])
    ax3.axhline(0, color="#374151", linewidth=0.8)
    ax3.set_title("高社融组 Q5 - 低社融组 Q1 的未来收益差", fontsize=14, loc="left")
    ax3.set_ylabel("收益差，百分点")
    ax3.grid(axis="y", alpha=0.2)
    ax3.tick_params(axis="x", labelrotation=0, labelsize=9)
    for bar in bars:
        value = bar.get_height()
        ax3.text(bar.get_x() + bar.get_width() / 2, value + (0.25 if value >= 0 else -0.55), f"{value:.1f}", ha="center", fontsize=9)

    fig.suptitle("社融存量同比增速与大盘指数关系回测（2015-2026）", fontsize=18, x=0.08, ha="left")
    fig.text(
        0.08,
        0.02,
        "口径：社融使用 MacroMicro 中国-社会融资规模存量(同比)公开页面嵌入序列，来源标注为中国人民银行；"
        "指数用 ClickHouse 月末收盘价；为避免未来函数，M月社融信号从M+1月开始预测未来收益。",
        fontsize=10,
        color="#4b5563",
    )
    fig.savefig(OUT, bbox_inches="tight")
    print(OUT)


if __name__ == "__main__":
    plot()
