"""Client for the T3 Code server API.

T3 Code exposes two transports, both authenticated with a scoped bearer token
issued by ``t3 auth session issue``:

* HTTP: ``GET /api/auth/session`` reports the token's scopes, and
  ``POST /api/auth/websocket-ticket/rpc`` mints a short-lived ticket for the
  WebSocket upgrade (browsers cannot send headers on a WebSocket).
* WebSocket ``/ws?orchestrationProtocol=2&wsTicket=...``: Effect RPC encoded as
  JSON. Requests are ``{"_tag": "Request", "id", "tag", "payload", "headers"}``;
  the server answers with ``Exit`` (final value) or ``Chunk`` (stream values,
  which the client acknowledges with ``Ack``).
"""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable
import itertools
import json
import logging
import re
from typing import Any
from urllib.parse import quote, urlsplit, urlunsplit
import uuid

import aiohttp

from .const import ORCHESTRATION_PROTOCOL

_LOGGER = logging.getLogger(__name__)

REQUEST_TIMEOUT = 30
WS_MAX_MSG_SIZE = 64 * 1024 * 1024

StreamCallback = Callable[[list[Any]], Awaitable[None] | None]
# Called once when the server ends a stream on its own (argument: the reason).
StreamEndCallback = Callable[[str], None]

_TICKET_RE = re.compile(r"(wsTicket=)[^&\s'\"]+")


def scrub(text: str | None) -> str | None:
    """Remove WebSocket tickets from an error message."""
    if text is None:
        return None
    return _TICKET_RE.sub(r"\1***", text)


class T3CodeError(Exception):
    """Base error."""


class T3CodeConnectionError(T3CodeError):
    """The server cannot be reached or the socket dropped."""


class T3CodeAuthError(T3CodeError):
    """The token is invalid, expired or revoked."""


class T3CodeRpcError(T3CodeError):
    """An RPC call failed on the server."""

    def __init__(self, tag: str, message: str, cause: Any = None) -> None:
        super().__init__(f"{tag}: {message}")
        self.tag = tag
        self.cause = cause


def normalize_url(url: str) -> str:
    """Normalize a user supplied server URL."""
    url = url.strip()
    if "://" not in url:
        url = f"http://{url}"
    parts = urlsplit(url)
    path = parts.path.rstrip("/")
    return urlunsplit((parts.scheme, parts.netloc, path, "", ""))


def new_id() -> str:
    """Return a fresh id for commands and messages."""
    return str(uuid.uuid4())


def _describe_cause(cause: Any) -> str:
    """Turn an Effect ``Cause`` (JSON) into a readable message."""
    if isinstance(cause, list):
        return "; ".join(_describe_cause(item) for item in cause) or "unknown error"
    if isinstance(cause, dict):
        tag = cause.get("_tag")
        if tag == "Fail":
            error = cause.get("error")
            if isinstance(error, dict):
                return str(
                    error.get("message")
                    or error.get("detail")
                    or error.get("reason")
                    or error.get("_tag")
                    or error
                )
            return str(error)
        if tag == "Die":
            return str(cause.get("defect"))
        if tag == "Interrupt":
            return "interrupted"
        return json.dumps(cause)[:500]
    return str(cause)


class T3CodeClient:
    """Async client for one T3 Code environment."""

    def __init__(
        self,
        session: aiohttp.ClientSession,
        url: str,
        token: str,
        *,
        verify_ssl: bool = True,
    ) -> None:
        self._session = session
        self.base_url = normalize_url(url)
        self._token = token.strip()
        self._ssl = verify_ssl

        self._ws: aiohttp.ClientWebSocketResponse | None = None
        self._reader: asyncio.Task[None] | None = None
        self._ids = itertools.count(1)
        self._pending: dict[str, asyncio.Future[Any]] = {}
        self._streams: dict[str, StreamCallback] = {}
        self._stream_ends: dict[str, StreamEndCallback] = {}
        self._request_tags: dict[str, str] = {}
        self._send_lock = asyncio.Lock()
        self._closed_event = asyncio.Event()
        self._closed_event.set()
        self.disconnect_reason: str | None = None

    # ------------------------------------------------------------------ HTTP

    @property
    def _headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self._token}"}

    async def _http(self, method: str, path: str) -> Any:
        try:
            async with self._session.request(
                method,
                f"{self.base_url}{path}",
                headers=self._headers,
                ssl=self._ssl,
                timeout=aiohttp.ClientTimeout(total=REQUEST_TIMEOUT),
            ) as resp:
                if resp.status in (401, 403):
                    raise T3CodeAuthError(f"HTTP {resp.status} from {path}")
                if resp.status >= 400:
                    text = await resp.text()
                    raise T3CodeConnectionError(
                        f"HTTP {resp.status} from {path}: {text[:200]}"
                    )
                try:
                    return await resp.json(content_type=None)
                except ValueError as err:
                    raise T3CodeConnectionError(
                        f"{self.base_url} does not look like a T3 Code server"
                    ) from err
        except (aiohttp.ClientError, TimeoutError) as err:
            raise T3CodeConnectionError(
                f"Cannot reach {self.base_url}: {err}"
            ) from err

    async def async_get_auth_session(self) -> dict[str, Any]:
        """Return the token's session (scopes, expiry). Raises on invalid token."""
        data = await self._http("GET", "/api/auth/session")
        if not isinstance(data, dict) or "auth" not in data:
            raise T3CodeConnectionError(
                f"{self.base_url} does not look like a T3 Code server"
            )
        if not data.get("authenticated"):
            raise T3CodeAuthError("The token was not accepted")
        return data

    async def _async_ws_ticket(self) -> str:
        data = await self._http("POST", "/api/auth/websocket-ticket/rpc")
        ticket = data.get("ticket") if isinstance(data, dict) else None
        if not ticket:
            raise T3CodeAuthError("The server did not return a WebSocket ticket")
        return str(ticket)

    # ------------------------------------------------------------- WebSocket

    @property
    def connected(self) -> bool:
        """Whether the RPC socket is open."""
        return self._ws is not None and not self._ws.closed

    async def async_connect(self) -> None:
        """Open the RPC WebSocket."""
        await self.async_disconnect()
        ticket = await self._async_ws_ticket()
        parts = urlsplit(self.base_url)
        scheme = "wss" if parts.scheme == "https" else "ws"
        ws_url = urlunsplit(
            (
                scheme,
                parts.netloc,
                f"{parts.path}/ws",
                f"orchestrationProtocol={ORCHESTRATION_PROTOCOL}"
                f"&wsTicket={quote(ticket, safe='')}",
                "",
            )
        )
        try:
            async with asyncio.timeout(REQUEST_TIMEOUT):
                self._ws = await self._session.ws_connect(
                    ws_url,
                    ssl=self._ssl,
                    heartbeat=30,
                    max_msg_size=WS_MAX_MSG_SIZE,
                    compress=15,
                    timeout=aiohttp.ClientWSTimeout(ws_close=10),
                )
        except aiohttp.WSServerHandshakeError as err:
            if err.status in (401, 403, 1008):
                raise T3CodeAuthError(f"WebSocket refused: {err.status}") from err
            # Never str(err): it includes the URL, and with it the ticket.
            raise T3CodeConnectionError(
                f"WebSocket handshake failed: {err.status} {err.message}"
            ) from err
        except (aiohttp.ClientError, TimeoutError) as err:
            raise T3CodeConnectionError(
                f"WebSocket connect failed: {scrub(str(err)) or type(err).__name__}"
            ) from err
        self.disconnect_reason = None
        self._closed_event.clear()
        self._reader = asyncio.create_task(self._read_loop(), name="t3code-ws-reader")

    async def async_disconnect(self) -> None:
        """Close the socket and fail outstanding calls."""
        ws, self._ws = self._ws, None
        reader, self._reader = self._reader, None
        if ws is not None and not ws.closed:
            await ws.close()
        if reader is not None and reader is not asyncio.current_task():
            reader.cancel()
            try:
                await reader
            except (asyncio.CancelledError, Exception):  # noqa: BLE001
                pass
        self._fail_pending(T3CodeConnectionError("Disconnected"))
        self._closed_event.set()

    async def async_wait_closed(self) -> None:
        """Wait until the socket closes."""
        await self._closed_event.wait()

    def _fail_pending(self, err: Exception) -> None:
        for future in self._pending.values():
            if not future.done():
                future.set_exception(err)
        self._pending.clear()
        self._streams.clear()
        self._stream_ends.clear()
        self._request_tags.clear()

    async def _send(self, message: dict[str, Any]) -> None:
        ws = self._ws
        if ws is None or ws.closed:
            raise T3CodeConnectionError("Not connected")
        async with self._send_lock:
            try:
                await ws.send_str(json.dumps(message, separators=(",", ":")))
            except (aiohttp.ClientError, ConnectionResetError, RuntimeError) as err:
                raise T3CodeConnectionError(f"Send failed: {err}") from err

    async def _read_loop(self) -> None:
        ws = self._ws
        assert ws is not None
        try:
            async for msg in ws:
                if msg.type == aiohttp.WSMsgType.TEXT:
                    try:
                        data = json.loads(msg.data)
                    except ValueError:
                        _LOGGER.debug("Ignoring non JSON frame")
                        continue
                    await self._handle(data)
                elif msg.type in (aiohttp.WSMsgType.CLOSE, aiohttp.WSMsgType.CLOSING):
                    break
                elif msg.type == aiohttp.WSMsgType.ERROR:
                    self.disconnect_reason = scrub(str(ws.exception()))
                    break
        except asyncio.CancelledError:
            raise
        except Exception as err:  # noqa: BLE001
            _LOGGER.exception("T3 Code socket reader failed")
            self.disconnect_reason = scrub(str(err))
        finally:
            if self.disconnect_reason is None:
                self.disconnect_reason = f"closed ({ws.close_code})"
            if self._ws is ws:
                self._ws = None
            self._fail_pending(T3CodeConnectionError(self.disconnect_reason))
            self._closed_event.set()

    async def _handle(self, data: dict[str, Any]) -> None:
        tag = data.get("_tag")
        if tag == "Chunk":
            request_id = str(data.get("requestId"))
            future = self._pending.get(request_id)
            if future is not None and request_id not in self._streams:
                # A one-shot call to a streaming method: take the first value.
                values = data.get("values") or []
                if not future.done():
                    future.set_result(values[0] if values else None)
                try:
                    await self._send({"_tag": "Interrupt", "requestId": request_id})
                except T3CodeConnectionError:
                    pass
                return
            callback = self._streams.get(request_id)
            # Acknowledge first so the server keeps streaming.
            try:
                await self._send({"_tag": "Ack", "requestId": request_id})
            except T3CodeConnectionError:
                return
            if callback is not None:
                try:
                    result = callback(data.get("values") or [])
                    if asyncio.iscoroutine(result):
                        await result
                except Exception:  # noqa: BLE001
                    _LOGGER.exception("Error handling stream values")
        elif tag == "Exit":
            request_id = str(data.get("requestId"))
            was_stream = self._streams.pop(request_id, None) is not None
            on_end = self._stream_ends.pop(request_id, None)
            future = self._pending.pop(request_id, None)
            exit_ = data.get("exit") or {}
            if future is None or future.done():
                tag_name = self._request_tags.pop(request_id, "stream")
                if was_stream:
                    reason = (
                        _describe_cause(exit_.get("cause"))
                        if exit_.get("_tag") == "Failure"
                        else "ended by the server"
                    )
                    _LOGGER.debug("Stream %s (%s) ended: %s", request_id, tag_name, reason)
                    if on_end is not None:
                        on_end(f"{tag_name}: {reason}")
                return
            if exit_.get("_tag") == "Success":
                future.set_result(exit_.get("value"))
            else:
                cause = exit_.get("cause")
                future.set_exception(
                    T3CodeRpcError(
                        self._request_tags.pop(request_id, "rpc"),
                        _describe_cause(cause),
                        cause,
                    )
                )
            self._request_tags.pop(request_id, None)
        elif tag == "Ping":
            try:
                await self._send({"_tag": "Pong"})
            except T3CodeConnectionError:
                return
        elif tag == "Pong":
            return
        elif tag in ("Defect", "ClientProtocolError"):
            _LOGGER.warning("T3 Code protocol error: %s", data)
        else:
            _LOGGER.debug("Unhandled frame %s", tag)

    async def async_call(
        self, tag: str, payload: dict[str, Any] | None = None, *, timeout: float = REQUEST_TIMEOUT
    ) -> Any:
        """Call an RPC method and return its value."""
        request_id = str(next(self._ids))
        future: asyncio.Future[Any] = asyncio.get_running_loop().create_future()
        self._pending[request_id] = future
        self._request_tags[request_id] = tag
        try:
            await self._send(
                {
                    "_tag": "Request",
                    "id": request_id,
                    "tag": tag,
                    "payload": payload or {},
                    "headers": [],
                }
            )
            async with asyncio.timeout(timeout):
                return await future
        except TimeoutError as err:
            raise T3CodeConnectionError(f"{tag} timed out") from err
        finally:
            self._pending.pop(request_id, None)
            self._request_tags.pop(request_id, None)

    async def async_subscribe(
        self,
        tag: str,
        payload: dict[str, Any] | None,
        callback: StreamCallback,
        *,
        on_end: StreamEndCallback | None = None,
    ) -> str:
        """Start a streaming RPC. Values are delivered to ``callback``.

        ``on_end`` is called if the server ends the stream while the socket
        stays open (not when the socket closes or on ``async_unsubscribe``).
        """
        request_id = str(next(self._ids))
        self._streams[request_id] = callback
        self._request_tags[request_id] = tag
        if on_end is not None:
            self._stream_ends[request_id] = on_end
        try:
            await self._send(
                {
                    "_tag": "Request",
                    "id": request_id,
                    "tag": tag,
                    "payload": payload or {},
                    "headers": [],
                }
            )
        except T3CodeError:
            self._streams.pop(request_id, None)
            self._stream_ends.pop(request_id, None)
            self._request_tags.pop(request_id, None)
            raise
        return request_id

    async def async_unsubscribe(self, request_id: str) -> None:
        """Interrupt a streaming RPC."""
        self._streams.pop(request_id, None)
        self._stream_ends.pop(request_id, None)
        self._request_tags.pop(request_id, None)
        if self.connected:
            await self._send({"_tag": "Interrupt", "requestId": request_id})

    # ------------------------------------------------------------ Helpers

    async def async_dispatch(self, command: dict[str, Any]) -> Any:
        """Dispatch an orchestration command."""
        command = {"commandId": new_id(), **command}
        return await self.async_call("orchestration.dispatchCommand", command)
