"""Task 3 (first part): pausing threads with sleep()."""
import threading
import time

RUN_TIME = 1.5  # seconds
prints = {"A": 0, "B": 0}


def tick(name, delay, start):
    while time.perf_counter() - start < RUN_TIME:
        prints[name] += 1
        elapsed = time.perf_counter() - start
        # \n is inside the text so two outputs do not join on one line
        print(f"{elapsed:4.1f}s  Thread {name} (sleeps {delay}s)\n", end="")
        time.sleep(delay)


if __name__ == "__main__":
    start = time.perf_counter()
    a = threading.Thread(target=tick, args=("A", 0.1, start))
    b = threading.Thread(target=tick, args=("B", 0.3, start))
    a.start()
    b.start()
    a.join()
    b.join()
    print(f"A printed {prints['A']} times, B printed {prints['B']} times")
