"""Frontend static asset registration for T3 Code custom Lovelace cards."""

from __future__ import annotations

import hashlib
import logging
from pathlib import Path

from homeassistant.components.frontend import DATA_EXTRA_MODULE_URL, add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

FRONTEND_DIR = Path(__file__).parent / "frontend"
CARDS_FILENAME = "t3code-cards.js"
CARDS_URL_PATH = f"/{DOMAIN}/{CARDS_FILENAME}"
DATA_FRONTEND_REGISTERED = f"{DOMAIN}_frontend_registered"


def _file_digest(path: Path) -> str:
    """Compute a short SHA-256 hex digest for cache-busting."""
    return hashlib.sha256(path.read_bytes()).hexdigest()[:10]


async def async_register_frontend(hass: HomeAssistant) -> None:
    """Serve and auto-register the T3 Code Lovelace cards module."""
    if hass.data.get(DATA_FRONTEND_REGISTERED):
        return

    if hass.http is None or DATA_EXTRA_MODULE_URL not in hass.data:
        return

    cards_path = FRONTEND_DIR / CARDS_FILENAME
    if not await hass.async_add_executor_job(cards_path.is_file):
        _LOGGER.warning("T3 Code frontend bundle missing at %s", cards_path)
        return

    digest = await hass.async_add_executor_job(_file_digest, cards_path)
    await hass.http.async_register_static_paths(
        [StaticPathConfig(CARDS_URL_PATH, str(cards_path), cache_headers=True)]
    )
    add_extra_js_url(hass, f"{CARDS_URL_PATH}?v={digest}")
    hass.data[DATA_FRONTEND_REGISTERED] = True
