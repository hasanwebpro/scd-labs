"""Main controller: runs the primary module and calls recovery on failure."""
import os
import random

import primary
import recovery

CHECKPOINT = "checkpoint.json"
SEED = 16
FAILURE_RATE = 0.1
MAX_RECOVERIES = 15

RECORDS = [
    ("S101", 154), ("S102", 87), ("S103", 192), ("S104", 121),
    ("S105", 64), ("S106", 178), ("S107", 99), ("S108", 140),
    ("S109", 111), ("S110", 183), ("S111", 72), ("S112", 165),
    ("S113", 98), ("S114", 130), ("S115", 59), ("S116", 200),
    ("S117", 101), ("S118", 148), ("S119", 93), ("S120", 175),
]


def clear_old_files() -> None:
    """Remove checkpoint files left over from an earlier run."""
    for suffix in ("", ".bak", ".tmp"):
        if os.path.exists(CHECKPOINT + suffix):
            os.remove(CHECKPOINT + suffix)


def show_results(state: recovery.State) -> None:
    """Print the result table and the class summary."""
    print("\nFINAL RESULTS")
    print(f"{'No.':<4}{'ID':<7}{'Marks':>6}{'Percent':>10}  Status")
    for number, row in enumerate(state["results"], start=1):
        print(f"{number:<4}{row['id']:<7}{row['marks']:>6}"
              f"{row['percentage']:>9.2f}%  {row['status']}")
    average = state["percentage_sum"] / state["processed"]
    print("\nSUMMARY")
    print(f"Total students processed : {state['processed']}")
    print(f"Passed students          : {state['passed']}")
    print(f"Failed students          : {state['failed']}")
    print(f"Class average            : {average:.2f}%")


def check_integrity(state: recovery.State) -> None:
    """Confirm that no record was lost or processed twice."""
    ids = [row["id"] for row in state["results"]]
    assert len(ids) == len(RECORDS), "a record was lost"
    assert len(set(ids)) == len(ids), "a record was duplicated"
    assert ids == [record[0] for record in RECORDS], "wrong order"
    assert state["passed"] + state["failed"] == state["processed"]
    print("\nIntegrity check passed: all 20 records processed exactly once.")


def main() -> None:
    """Process every record, recovering after each failure."""
    clear_old_files()
    rng = random.Random(SEED)
    state = recovery.new_state()
    recovery.save_checkpoint(state, CHECKPOINT)
    failures = 0

    print(f"Processing {len(RECORDS)} student records...\n")
    while state["next_index"] < len(RECORDS):
        try:
            primary.run(RECORDS, state, CHECKPOINT, rng, FAILURE_RATE)
        except primary.SimulatedFailure as error:
            failures += 1
            print(f"[MAIN] Primary module failed: {error}")
            if failures > MAX_RECOVERIES:
                raise RuntimeError("too many failures, giving up") from error
            print("[MAIN] Passing control to the recovery module.")
            state = recovery.recover(CHECKPOINT)
            print(f"[MAIN] Resuming from record {state['next_index'] + 1}.")

    print(f"\nPrimary failures handled: {failures}")
    show_results(state)
    check_integrity(state)


if __name__ == "__main__":
    main()
