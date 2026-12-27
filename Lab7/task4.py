"""Task 4: the same CPU work in 2 threads and in 2 processes."""
import multiprocessing
import threading
import time

LIMIT = 5_000_000


def count_up():
    number = 0
    while number < LIMIT:
        number += 1


def time_two(worker_class):
    """Run count_up in two workers and return the seconds taken."""
    workers = [worker_class(target=count_up) for _ in range(2)]
    start = time.perf_counter()
    for w in workers:
        w.start()
    for w in workers:
        w.join()
    return time.perf_counter() - start


if __name__ == "__main__":
    thread_time = time_two(threading.Thread)
    process_time = time_two(multiprocessing.Process)

    print(f"2 threads  : {thread_time:.3f} seconds")
    print(f"2 processes: {process_time:.3f} seconds")
    print(f"Threads took {thread_time / process_time:.2f} times as long as processes")
