"""Backup and recovery module: saves checkpoints and restores them."""
import json
import os
import shutil
from typing import Any, Dict

State = Dict[str, Any]


def new_state() -> State:
    """Return an empty processing state (nothing done yet)."""
    return {"next_index": 0, "results": [], "processed": 0,
            "passed": 0, "failed": 0, "percentage_sum": 0.0}


def save_checkpoint(state: State, path: str) -> None:
    """Write the state to disk safely and keep one backup copy."""
    temp_path = path + ".tmp"
    with open(temp_path, "w", encoding="utf-8") as handle:
        json.dump(state, handle)
    if os.path.exists(path):
        shutil.copyfile(path, path + ".bak")
    os.replace(temp_path, path)  # the switch is all-or-nothing


def _read(path: str) -> State:
    """Read and check one checkpoint file."""
    with open(path, encoding="utf-8") as handle:
        state: State = json.load(handle)
    if state["processed"] != len(state["results"]):
        raise ValueError("checkpoint counts do not match its results")
    if state["next_index"] != state["processed"]:
        raise ValueError("checkpoint position does not match its counts")
    return state


def recover(path: str) -> State:
    """Restore the last saved checkpoint (or its backup if damaged)."""
    for candidate in (path, path + ".bak"):
        try:
            state = _read(candidate)
            source = "checkpoint" if candidate == path else "backup copy"
            print(f"[RECOVERY] Restored the {source}: "
                  f"{state['processed']} records already completed.")
            return state
        except (OSError, ValueError, KeyError) as error:
            print(f"[RECOVERY] Could not use {candidate}: {error}")
    print("[RECOVERY] No usable checkpoint found. Starting from record 1.")
    return new_state()
