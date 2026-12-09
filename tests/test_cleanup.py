"""Orphaned entities are removed; nothing is removed before data is loaded."""

from types import SimpleNamespace

from homeassistant.helpers import device_registry as dr, entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.t3code.coordinator import T3CodeData
from custom_components.t3code.entity import async_cleanup_devices

E = "entry1"


def _setup(hass):
    entry = MockConfigEntry(
        domain="t3code",
        entry_id=E,
        options={"project_devices": True, "thread_entities": "pinned"},
    )
    entry.add_to_hass(hass)
    devs = dr.async_get(hass)
    ents = er.async_get(hass)
    hub = devs.async_get_or_create(config_entry_id=E, identifiers={("t3code", E)})
    proj_old = devs.async_get_or_create(
        config_entry_id=E, identifiers={("t3code", f"{E}_project_old")}
    )
    proj_new = devs.async_get_or_create(
        config_entry_id=E, identifiers={("t3code", f"{E}_project_keep")}
    )
    mk = (
        lambda uid, dev: ents.async_get_or_create(
            "sensor", "t3code", uid, config_entry=entry, device_id=dev.id
        ).entity_id
    )
    ids = {
        "task_keep": mk(f"{E}_task_keep_last_run", hub),
        "task_gone": mk(f"{E}_task_gone_last_run", hub),
        "task_prefix_clash": mk(f"{E}_task_keep2_last_run", hub),
        "prov_keep": mk(f"{E}_provider_claude", hub),
        "prov_gone": mk(f"{E}_provider_old", hub),
        "proj_old": mk(f"{E}_project_old_sessions", proj_old),
        "proj_keep": mk(f"{E}_project_keep_sessions", proj_new),
        "hub": mk(f"{E}_running_sessions", hub),
    }
    return entry, ids, ents


def _coord(hass, entry, **data):
    return SimpleNamespace(hass=hass, config_entry=entry, data=T3CodeData(synced=True, **data))


async def test_not_loaded_keeps_everything_but_old_projects(hass):
    entry, ids, ents = _setup(hass)
    c = _coord(hass, entry, projects={"keep": {"id": "keep"}})
    async_cleanup_devices(hass, c)
    left = {k for k, v in ids.items() if ents.async_get(v)}
    assert left == set(ids) - {"proj_old"}


async def test_loaded_removes_orphans(hass):
    entry, ids, ents = _setup(hass)
    c = _coord(
        hass,
        entry,
        projects={"keep": {"id": "keep"}},
        scheduled_tasks={"keep": {"id": "keep"}},
        tasks_loaded=True,
        providers={"claude": {"enabled": True}},
        providers_loaded=True,
    )
    async_cleanup_devices(hass, c)
    left = {k for k, v in ids.items() if ents.async_get(v)}
    assert left == {"task_keep", "prov_keep", "proj_keep", "hub"}


async def test_not_synced_does_nothing(hass):
    entry, ids, ents = _setup(hass)
    c = _coord(hass, entry, tasks_loaded=True, providers_loaded=True)
    c.data.synced = False
    async_cleanup_devices(hass, c)
    assert all(ents.async_get(v) for v in ids.values())
