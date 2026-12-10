"""Frontend bundle registration and brand asset tests."""

import struct
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock

from homeassistant.components.frontend import DATA_EXTRA_MODULE_URL, UrlManager
from homeassistant.components.http import StaticPathConfig

from custom_components.t3code.frontend import (
    CARDS_FILENAME,
    CARDS_URL_PATH,
    DATA_FRONTEND_REGISTERED,
    FRONTEND_DIR,
    async_register_frontend,
)

EXPECTED_TAGS = (
    "t3code-attention-card",
    "t3code-status-card",
    "t3code-usage-card",
    "t3code-sessions-card",
    "t3code-prs-card",
    "t3code-projects-card",
    "t3code-providers-card",
    "t3code-tokens-card",
    "t3code-summary-card",
    "t3code-daily-chart-card",
)


def _png_info(path: Path) -> tuple[int, int, int]:
    data = path.read_bytes()
    assert data[:8] == b"\x89PNG\r\n\x1a\n"
    chunk_type = data[12:16]
    assert chunk_type == b"IHDR"
    width, height, _bit_depth, color_type = struct.unpack(">IIBB", data[16:26])
    return width, height, color_type


def test_cards_bundle_contains_all_tags():
    js_path = Path(FRONTEND_DIR) / CARDS_FILENAME
    assert js_path.is_file()
    content = js_path.read_text(encoding="utf-8")
    for tag in EXPECTED_TAGS:
        assert tag in content


def test_brand_icons_valid_png_dimensions():
    brand_dir = Path(FRONTEND_DIR).parent / "brand"
    icon_1x = brand_dir / "icon.png"
    icon_2x = brand_dir / "icon@2x.png"
    assert icon_1x.is_file()
    assert icon_2x.is_file()
    assert _png_info(icon_1x) == (256, 256, 6)
    assert _png_info(icon_2x) == (512, 512, 6)


async def test_register_frontend_noop_without_http_or_frontend(hass):
    hass.http = None
    await async_register_frontend(hass)
    assert DATA_FRONTEND_REGISTERED not in hass.data

    hass.http = MagicMock()
    hass.http.async_register_static_paths = AsyncMock()
    hass.data.pop(DATA_EXTRA_MODULE_URL, None)
    await async_register_frontend(hass)
    hass.http.async_register_static_paths.assert_not_awaited()
    assert DATA_FRONTEND_REGISTERED not in hass.data


async def test_register_frontend_registers_static_and_module_once(hass):
    hass.http = MagicMock()
    hass.http.async_register_static_paths = AsyncMock()
    url_mgr = UrlManager(lambda _a, _b: None, [])
    hass.data[DATA_EXTRA_MODULE_URL] = url_mgr

    await async_register_frontend(hass)
    assert hass.data[DATA_FRONTEND_REGISTERED] is True
    hass.http.async_register_static_paths.assert_awaited_once()
    configs = hass.http.async_register_static_paths.call_args.args[0]
    assert len(configs) == 1
    assert isinstance(configs[0], StaticPathConfig)
    assert configs[0].url_path == CARDS_URL_PATH
    assert Path(configs[0].path).name == CARDS_FILENAME
    assert len(url_mgr.urls) == 1
    registered_url = next(iter(url_mgr.urls))
    assert registered_url.startswith(f"{CARDS_URL_PATH}?v=")

    await async_register_frontend(hass)
    hass.http.async_register_static_paths.assert_awaited_once()
    assert len(url_mgr.urls) == 1
