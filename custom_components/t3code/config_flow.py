"""Config flow for T3 Code."""

from __future__ import annotations

from collections.abc import Mapping
import logging
from typing import Any

import voluptuous as vol

from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlow,
)
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.selector import (
    BooleanSelector,
    NumberSelector,
    NumberSelectorConfig,
    NumberSelectorMode,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
    TextSelector,
    TextSelectorConfig,
    TextSelectorType,
)

from .api import T3CodeAuthError, T3CodeClient, T3CodeError, normalize_url
from .const import (
    CONF_INCLUDE_SUBAGENTS,
    CONF_PROJECT_DEVICES,
    CONF_SCAN_INTERVAL,
    CONF_SIDEBAR_PANEL,
    CONF_THREAD_ENTITIES,
    CONF_TOKEN,
    CONF_URL,
    CONF_USAGE,
    CONF_VERIFY_SSL,
    DEFAULT_INCLUDE_SUBAGENTS,
    DEFAULT_PROJECT_DEVICES,
    DEFAULT_SCAN_INTERVAL,
    DEFAULT_SIDEBAR_PANEL,
    DEFAULT_THREAD_ENTITIES,
    DEFAULT_USAGE,
    DOMAIN,
    SCOPE_DIAGNOSTICS,
    SCOPE_OPERATE,
    SCOPE_READ,
    THREAD_ENTITY_MODES,
)

_LOGGER = logging.getLogger(__name__)

DEFAULT_URL = "http://192.168.1.10:3773"


class MissingScope(Exception):
    """The token lacks orchestration:read."""


async def _validate(hass: HomeAssistant, data: dict[str, Any]) -> dict[str, Any]:
    """Check the URL and token; return the auth session."""
    verify_ssl = data.get(CONF_VERIFY_SSL, True)
    client = T3CodeClient(
        async_get_clientsession(hass, verify_ssl=verify_ssl),
        data[CONF_URL],
        data[CONF_TOKEN],
        verify_ssl=verify_ssl,
    )
    session = await client.async_get_auth_session()
    scopes = set(session.get("scopes") or []) | set(session.get("permissions") or [])
    if SCOPE_READ not in scopes:
        raise MissingScope
    # Make sure the socket works too (tickets, protocol version).
    try:
        await client.async_connect()
        config = await client.async_call("server.getConfig", timeout=60)
    finally:
        await client.async_disconnect()
    env = (config or {}).get("environment") or {}
    return {"session": session, "environment": env, "scopes": scopes}


def _server_id(info: dict[str, Any]) -> str | None:
    """The T3 Code environment id, the entry's unique id."""
    return (info.get("environment") or {}).get("environmentId")


def _is_same_server(entry: ConfigEntry, info: dict[str, Any]) -> bool:
    """Whether a reauth/reconfigure target is the server the entry was made for.

    Changing the address of the same server (a new IP) is fine. Entries created
    when the server reported no id used the URL as unique id; those can't be
    checked, so they are accepted and upgraded to the environment id.
    """
    server_id = _server_id(info)
    if not server_id or entry.unique_id in (None, server_id):
        return True
    return entry.unique_id == entry.data.get(CONF_URL)


def _user_schema(defaults: Mapping[str, Any], *, token_optional: bool = False) -> vol.Schema:
    token_key = vol.Optional(CONF_TOKEN) if token_optional else vol.Required(CONF_TOKEN)
    return vol.Schema(
        {
            vol.Required(CONF_URL, default=defaults.get(CONF_URL, DEFAULT_URL)): TextSelector(
                TextSelectorConfig(type=TextSelectorType.URL)
            ),
            token_key: TextSelector(
                TextSelectorConfig(type=TextSelectorType.PASSWORD)
            ),
            vol.Optional(
                CONF_VERIFY_SSL, default=defaults.get(CONF_VERIFY_SSL, True)
            ): BooleanSelector(),
        }
    )


class T3CodeConfigFlow(ConfigFlow, domain=DOMAIN):
    """Handle a config flow for T3 Code."""

    VERSION = 1

    def _used_by_other_entry(self, entry: ConfigEntry, server_id: str | None) -> bool:
        """Whether another entry already has this server's id as unique id."""
        if not server_id:
            return False
        other = self.hass.config_entries.async_entry_for_domain_unique_id(DOMAIN, server_id)
        return other is not None and other.entry_id != entry.entry_id

    async def _try(
        self, user_input: dict[str, Any], errors: dict[str, str]
    ) -> dict[str, Any] | None:
        try:
            return await _validate(self.hass, user_input)
        except T3CodeAuthError:
            errors["base"] = "invalid_auth"
        except MissingScope:
            errors["base"] = "missing_scope"
        except T3CodeError as err:
            _LOGGER.debug("Cannot connect: %s", err)
            errors["base"] = "cannot_connect"
        except Exception:  # noqa: BLE001
            _LOGGER.exception("Unexpected error validating T3 Code")
            errors["base"] = "unknown"
        return None

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """First step: server URL and token."""
        errors: dict[str, str] = {}
        placeholders = {
            "command": (
                't3 auth session issue --label "Home Assistant" --ttl 365d '
                f"--scope {SCOPE_READ} --scope {SCOPE_OPERATE} "
                f"--scope {SCOPE_DIAGNOSTICS} --token-only"
            )
        }
        if user_input is not None:
            user_input[CONF_URL] = normalize_url(user_input[CONF_URL])
            info = await self._try(user_input, errors)
            if info is not None:
                env = info["environment"]
                await self.async_set_unique_id(env.get("environmentId") or user_input[CONF_URL])
                self._abort_if_unique_id_configured(
                    updates={
                        CONF_URL: user_input[CONF_URL],
                        CONF_TOKEN: user_input[CONF_TOKEN],
                        CONF_VERIFY_SSL: user_input.get(CONF_VERIFY_SSL, True),
                    }
                )
                title = f"T3 Code {env.get('label') or ''}".strip()
                if SCOPE_OPERATE not in info["scopes"]:
                    _LOGGER.warning(
                        "The token has no %s scope; switches, buttons and services "
                        "will fail",
                        SCOPE_OPERATE,
                    )
                return self.async_create_entry(title=title, data=user_input)
        return self.async_show_form(
            step_id="user",
            data_schema=_user_schema(user_input or {}),
            errors=errors,
            description_placeholders=placeholders,
        )

    async def async_step_reauth(
        self, entry_data: Mapping[str, Any]
    ) -> ConfigFlowResult:
        """The token stopped working."""
        return await self.async_step_reauth_confirm()

    async def async_step_reauth_confirm(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Ask for a new token."""
        entry = self._get_reauth_entry()
        errors: dict[str, str] = {}
        if user_input is not None:
            data = {
                **entry.data,
                CONF_URL: normalize_url(user_input.get(CONF_URL) or entry.data[CONF_URL]),
                CONF_TOKEN: user_input[CONF_TOKEN],
            }
            info = await self._try(data, errors)
            if info is not None:
                if not _is_same_server(entry, info):
                    return self.async_abort(reason="wrong_server")
                if self._used_by_other_entry(entry, _server_id(info)):
                    return self.async_abort(reason="server_in_use")
                return self.async_update_reload_and_abort(
                    entry, data=data, unique_id=_server_id(info) or entry.unique_id
                )
        return self.async_show_form(
            step_id="reauth_confirm",
            data_schema=vol.Schema(
                {
                    vol.Required(CONF_URL, default=entry.data[CONF_URL]): TextSelector(
                        TextSelectorConfig(type=TextSelectorType.URL)
                    ),
                    vol.Required(CONF_TOKEN): TextSelector(
                        TextSelectorConfig(type=TextSelectorType.PASSWORD)
                    ),
                }
            ),
            errors=errors,
            description_placeholders={"url": entry.data[CONF_URL]},
        )

    async def async_step_reconfigure(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Change URL or token."""
        entry = self._get_reconfigure_entry()
        errors: dict[str, str] = {}
        if user_input is not None:
            data = {
                **entry.data,
                **user_input,
                CONF_URL: normalize_url(user_input[CONF_URL]),
                # A blank token keeps the current one.
                CONF_TOKEN: (user_input.get(CONF_TOKEN) or "").strip() or entry.data[CONF_TOKEN],
            }
            info = await self._try(data, errors)
            if info is not None:
                if not _is_same_server(entry, info):
                    return self.async_abort(reason="wrong_server")
                if self._used_by_other_entry(entry, _server_id(info)):
                    return self.async_abort(reason="server_in_use")
                return self.async_update_reload_and_abort(
                    entry, data=data, unique_id=_server_id(info) or entry.unique_id
                )
        return self.async_show_form(
            step_id="reconfigure",
            data_schema=_user_schema(user_input or entry.data, token_optional=True),
            errors=errors,
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        """Options."""
        return T3CodeOptionsFlow()


class T3CodeOptionsFlow(OptionsFlow):
    """Options for T3 Code."""

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Manage options."""
        if user_input is not None:
            user_input[CONF_SCAN_INTERVAL] = int(user_input[CONF_SCAN_INTERVAL])
            return self.async_create_entry(data=user_input)
        options = self.config_entry.options
        return self.async_show_form(
            step_id="init",
            data_schema=vol.Schema(
                {
                    vol.Required(
                        CONF_THREAD_ENTITIES,
                        default=options.get(CONF_THREAD_ENTITIES, DEFAULT_THREAD_ENTITIES),
                    ): SelectSelector(
                        SelectSelectorConfig(
                            options=THREAD_ENTITY_MODES,
                            mode=SelectSelectorMode.LIST,
                            translation_key=CONF_THREAD_ENTITIES,
                        )
                    ),
                    vol.Required(
                        CONF_PROJECT_DEVICES,
                        default=options.get(CONF_PROJECT_DEVICES, DEFAULT_PROJECT_DEVICES),
                    ): BooleanSelector(),
                    vol.Required(
                        CONF_INCLUDE_SUBAGENTS,
                        default=options.get(CONF_INCLUDE_SUBAGENTS, DEFAULT_INCLUDE_SUBAGENTS),
                    ): BooleanSelector(),
                    vol.Required(
                        CONF_USAGE, default=options.get(CONF_USAGE, DEFAULT_USAGE)
                    ): BooleanSelector(),
                    vol.Required(
                        CONF_SIDEBAR_PANEL,
                        default=options.get(CONF_SIDEBAR_PANEL, DEFAULT_SIDEBAR_PANEL),
                    ): BooleanSelector(),
                    vol.Required(
                        CONF_SCAN_INTERVAL,
                        default=options.get(CONF_SCAN_INTERVAL, DEFAULT_SCAN_INTERVAL),
                    ): NumberSelector(
                        NumberSelectorConfig(
                            min=15,
                            max=3600,
                            step=5,
                            unit_of_measurement="s",
                            mode=NumberSelectorMode.BOX,
                        )
                    ),
                }
            ),
        )
