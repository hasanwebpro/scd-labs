"""Task 5 (self study): sharing one counter between processes."""
import multiprocessing
import threading

STEPS = 100_000
counter = 0  # ordinary global variable
thread_lock = threading.Lock()


def add_with_thread():
    global counter
    for _ in range(STEPS):
        with thread_lock:
            counter += 1


def add_without_sharing():
    global counter
    for _ in range(STEPS):
        counter += 1  # changes only this process's own copy


def add_with_sharing(shared):
    for _ in range(STEPS):
        with shared.get_lock():  # one process at a time
            shared.value += 1


def run_two(worker_class, target, args=()):
    workers = [worker_class(target=target, args=args) for _ in range(2)]
    for w in workers:
        w.start()
    for w in workers:
        w.join()


if __name__ == "__main__":
    run_two(threading.Thread, add_with_thread)
    print("Threads, global variable     :", counter)

    counter = 0
    run_two(multiprocessing.Process, add_without_sharing)
    print("Processes, global variable   :", counter)

    shared_counter = multiprocessing.Value("i", 0)
    run_two(multiprocessing.Process, add_with_sharing, (shared_counter,))
    print("Processes, shared Value      :", shared_counter.value)
