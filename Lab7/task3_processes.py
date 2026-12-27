"""Task 3 (second part): creating two processes."""
import multiprocessing
import os
import string
import time


def print_all(label, values):
    for value in values:
        # \n is inside the text so two outputs do not join on one line
        print(f"{label} (pid {os.getpid()}): {value}\n", end="", flush=True)
        time.sleep(0.05)


if __name__ == "__main__":
    numbers = multiprocessing.Process(target=print_all, args=("Numbers", range(1, 11)))
    letters = multiprocessing.Process(
        target=print_all, args=("Letters", string.ascii_uppercase)
    )

    numbers.start()
    letters.start()
    numbers.join()
    letters.join()

    print(f"Main program (pid {os.getpid()}): both processes are done")
