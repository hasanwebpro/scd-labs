"""Primary module: normal processing of the student records."""
import random
from typing import Dict, List, Tuple

from recovery import State, save_checkpoint

TOTAL_MARKS = 200
PASS_PERCENTAGE = 50.0

Record = Tuple[str, int]


class SimulatedFailure(Exception):
    """Random failure that the primary module raises on purpose."""


def process_record(record: Record) -> Dict[str, object]:
    """Work out the percentage and pass/fail status of one student."""
    student_id, marks = record
    percentage = round(marks / TOTAL_MARKS * 100, 2)
    status = "PASS" if percentage >= PASS_PERCENTAGE else "FAIL"
    return {"id": student_id, "marks": marks,
            "percentage": percentage, "status": status}


def run(records: List[Record], state: State, checkpoint_path: str,
        rng: random.Random, failure_rate: float) -> None:
    """Process records from state['next_index'] until done or failure."""
    while state["next_index"] < len(records):
        index = state["next_index"]
        student_id = records[index][0]

        if rng.random() < failure_rate:
            raise SimulatedFailure(
                f"crash before processing record {index + 1} ({student_id})")

        result = process_record(records[index])
        state["results"].append(result)
        state["processed"] += 1
        state["passed" if result["status"] == "PASS" else "failed"] += 1
        state["percentage_sum"] += result["percentage"]
        state["next_index"] = index + 1

        if rng.random() < failure_rate / 2:
            raise SimulatedFailure(
                f"crash after processing record {index + 1} ({student_id}) "
                "but before saving the checkpoint")

        save_checkpoint(state, checkpoint_path)
        print(f"[PRIMARY] Record {index + 1:>2} {student_id}: "
              f"{result['marks']}/{TOTAL_MARKS} = "
              f"{result['percentage']:>6.2f}%  {result['status']}")
