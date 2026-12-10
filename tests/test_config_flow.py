"""Reconfigure and reauth keep what the user doesn't change."""

from unittest.mock import AsyncMock, patch

from homeassistant.data_entry_flow import FlowResultType
from pytest_homeassistant_custom_component.common import MockConfigEntry

INFO = {"session": {}, "environment": {"environmentId": "env1"}, "scopes": {"orchestration:read"}}


def _entry(hass):
    entry = MockConfigEntry(
        domain="t3code",
        unique_id="env1",
        data={
            "url": "http://192.168.1.10:3773",
            "token": "old-token",
            "verify_ssl": True,
            "statistic_id": "t3code:frozen_daily_cost",
            "panel_url": "t3-code-frozen",
        },
    )
    entry.add_to_hass(hass)
    return entry


async def test_reconfigure_blank_token_keeps_current(hass):
    entry = _entry(hass)
    validate = AsyncMock(return_value=INFO)
    with (
        patch("custom_components.t3code.config_flow._validate", validate),
        patch("custom_components.t3code.async_setup_entry", return_value=True),
    ):
        result = await entry.start_reconfigure_flow(hass)
        assert result["type"] is FlowResultType.FORM
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {"url": "192.168.1.20:3773", "verify_ssl": True}
        )
        # Let the reload run while async_setup_entry is still patched.
        await hass.async_block_till_done()
    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "reconfigure_successful"
    assert entry.data["url"] == "http://192.168.1.20:3773"
    assert entry.data["token"] == "old-token"
    assert validate.await_args.args[1]["token"] == "old-token"
    # The frozen statistic id and dashboard path survive a reconfigure.
    assert entry.data["statistic_id"] == "t3code:frozen_daily_cost"
    assert entry.data["panel_url"] == "t3-code-frozen"


async def test_reauth_keeps_url_and_allows_changing_it(hass):
    entry = _entry(hass)
    with (
        patch("custom_components.t3code.config_flow._validate", AsyncMock(return_value=INFO)),
        patch("custom_components.t3code.async_setup_entry", return_value=True),
    ):
        result = await entry.start_reauth_flow(hass)
        assert result["step_id"] == "reauth_confirm"
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {"url": "http://192.168.1.10:3773", "token": "new-token"}
        )
        # Let the reload run while async_setup_entry is still patched.
        await hass.async_block_till_done()
    assert result["reason"] == "reauth_successful"
    assert entry.data["url"] == "http://192.168.1.10:3773"
    assert entry.data["token"] == "new-token"
    assert entry.data["statistic_id"] == "t3code:frozen_daily_cost"


async def test_reconfigure_to_another_server_is_refused(hass):
    entry = _entry(hass)
    other = {**INFO, "environment": {"environmentId": "env2"}}
    with (
        patch("custom_components.t3code.config_flow._validate", AsyncMock(return_value=other)),
        patch("custom_components.t3code.async_setup_entry", return_value=True),
    ):
        result = await entry.start_reconfigure_flow(hass)
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {"url": "192.168.1.99:3773", "token": "x", "verify_ssl": True}
        )
        # Let the reload run while async_setup_entry is still patched.
        await hass.async_block_till_done()
    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "wrong_server"
    assert entry.data["url"] == "http://192.168.1.10:3773"
    assert entry.data["token"] == "old-token"


async def test_legacy_url_unique_id_is_upgraded(hass):
    entry = MockConfigEntry(
        domain="t3code",
        unique_id="http://192.168.1.10:3773",
        data={"url": "http://192.168.1.10:3773", "token": "old-token", "verify_ssl": True},
    )
    entry.add_to_hass(hass)
    with (
        patch("custom_components.t3code.config_flow._validate", AsyncMock(return_value=INFO)),
        patch("custom_components.t3code.async_setup_entry", return_value=True),
    ):
        result = await entry.start_reconfigure_flow(hass)
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {"url": "192.168.1.20:3773", "verify_ssl": True}
        )
        # Let the reload run while async_setup_entry is still patched.
        await hass.async_block_till_done()
    assert result["reason"] == "reconfigure_successful"
    assert entry.unique_id == "env1"
    assert entry.data["url"] == "http://192.168.1.20:3773"


async def test_legacy_entry_cannot_take_another_entrys_server_id(hass):
    """A URL-keyed entry upgraded on reauth must not duplicate a unique id."""
    MockConfigEntry(domain="t3code", unique_id="env1", data={"url": "http://a", "token": "x"}).add_to_hass(hass)
    legacy = MockConfigEntry(
        domain="t3code",
        unique_id="http://192.168.1.10:3773",
        data={"url": "http://192.168.1.10:3773", "token": "old-token", "verify_ssl": True},
    )
    legacy.add_to_hass(hass)
    with (
        patch("custom_components.t3code.config_flow._validate", AsyncMock(return_value=INFO)),
        patch("custom_components.t3code.async_setup_entry", return_value=True),
    ):
        result = await legacy.start_reauth_flow(hass)
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {"url": "http://192.168.1.10:3773", "token": "new-token"}
        )
        # Let the reload run while async_setup_entry is still patched.
        await hass.async_block_till_done()
    assert result["reason"] == "server_in_use"
    assert legacy.unique_id == "http://192.168.1.10:3773"


async def test_adding_a_configured_server_updates_verify_ssl(hass):
    entry = MockConfigEntry(
        domain="t3code",
        unique_id="env1",
        data={"url": "https://t3.local", "token": "old-token", "verify_ssl": False},
    )
    entry.add_to_hass(hass)
    with (
        patch("custom_components.t3code.config_flow._validate", AsyncMock(return_value=INFO)),
        patch("custom_components.t3code.async_setup_entry", return_value=True),
    ):
        result = await hass.config_entries.flow.async_init("t3code", context={"source": "user"})
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"],
            {"url": "https://t3.local", "token": "new-token", "verify_ssl": True},
        )
        # Let the reload run while async_setup_entry is still patched.
        await hass.async_block_till_done()
    assert result["reason"] == "already_configured"
    assert entry.data["verify_ssl"] is True
    assert entry.data["token"] == "new-token"
