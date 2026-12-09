"""Usage summary and projection tests."""

from custom_components.t3code.coordinator import summarize_usage


def _bucket(day, provider, model, cost, *, uncached=0, cached=0, creation=0, output=0, savings=0.0, sessions=1):
    return {
        "day": day,
        "provider": provider,
        "model": model,
        "costUsd": cost,
        "cacheSavingsUsd": savings,
        "sessions": sessions,
        "totals": {
            "uncachedInputTokens": uncached,
            "cachedInputTokens": cached,
            "cacheCreationTokens": creation,
            "outputTokens": output,
        },
    }


def test_usage_summary_breakdown_and_cache():
    raw = {
        "sinceDay": "2026-12-07",
        "untilDay": "2026-12-07",
        "buckets": [
            _bucket(
                "2026-12-07",
                "claude",
                "claude-opus-5-5",
                12.50,
                uncached=1000,
                cached=9000,
                creation=500,
                output=200,
                savings=40.0,
                sessions=2,
            ),
            _bucket(
                "2026-12-07",
                "antigravity",
                "gemini-4-neon",
                1.50,
                uncached=500,
                cached=1500,
                creation=0,
                output=100,
                savings=2.5,
                sessions=1,
            ),
        ],
    }
    s = summarize_usage(raw)
    assert s["cost_usd"] == 14.0
    assert s["cache_savings_usd"] == 42.5
    assert s["cost_by_day"] == {"2026-12-07": 14.0}
    assert s["cost_by_provider"] == {"claude": 12.5, "antigravity": 1.5}
    assert s["cost_by_model"] == {"claude-opus-5-5": 12.5, "gemini-4-neon": 1.5}
    assert 0.8 < s["cache_hit_ratio"] < 0.9
    assert s["tokens_by_model"] == {"claude-opus-5-5": 10700, "gemini-4-neon": 2100}
    assert s["tokens_by_provider"] == {"claude": 10700, "antigravity": 2100}
    assert s["average_daily_usd"] == 14.0
    assert s["projected_usd"] is None


def test_projection():
    s = summarize_usage(
        {
            "sinceDay": "2026-12-01",
            "untilDay": "2026-12-10",
            "buckets": [
                _bucket("2026-12-01", "claude", "claude-opus-5-5", 5, output=10),
                _bucket("2026-12-10", "claude", "claude-opus-5-5", 15, output=10),
            ],
        }
    )
    assert s["average_daily_usd"] == 2.0
    assert s["projected_usd"] == 62.0
    assert list(s["cost_by_day"]) == ["2026-12-01", "2026-12-10"]
    assert s["tokens_by_day"]["2026-12-10"] == 10
