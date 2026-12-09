"""HTTP error mapping of the T3 Code client."""

import pytest

from homeassistant.helpers.aiohttp_client import async_get_clientsession

from custom_components.t3code.api import (
    T3CodeAuthError,
    T3CodeClient,
    T3CodeConnectionError,
)

URL = "http://t3.local:3773"


async def test_non_json_response_is_not_a_t3_server(hass, aioclient_mock):
    aioclient_mock.get(f"{URL}/api/auth/session", text="<html>router login</html>")
    client = T3CodeClient(async_get_clientsession(hass), URL, "tok")
    with pytest.raises(T3CodeConnectionError, match="does not look like a T3 Code server"):
        await client.async_get_auth_session()


async def test_rejected_token_is_auth_error(hass, aioclient_mock):
    aioclient_mock.get(f"{URL}/api/auth/session", status=401)
    client = T3CodeClient(async_get_clientsession(hass), URL, "tok")
    with pytest.raises(T3CodeAuthError):
        await client.async_get_auth_session()


async def test_unauthenticated_session_is_auth_error(hass, aioclient_mock):
    aioclient_mock.get(f"{URL}/api/auth/session", json={"auth": {}, "authenticated": False})
    client = T3CodeClient(async_get_clientsession(hass), URL, "tok")
    with pytest.raises(T3CodeAuthError):
        await client.async_get_auth_session()
