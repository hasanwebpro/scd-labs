# Task 5: share one counter between two processes
import threading
import multiprocessing

# Shared global variable
counter = 0


def increment():
    # Used by the threads, which share the global variable
    global counter
    for _ in range(100000):
        counter += 1


def increment_shared(shared):
    # Used by the processes, which share a Value
    for _ in range(100000):
        # The lock lets only one process change the counter at a time
        with shared.get_lock():
            shared.value += 1


if __name__ == "__main__":
    # 1. MULTITHREADING
    t1 = threading.Thread(target=increment)
    t2 = threading.Thread(target=increment)
    t1.start()
    t2.start()
    t1.join()
    t2.join()
    print("Thread counter:", counter)

    # 2. MULTIPROCESSING
    # Value keeps the number in memory that both processes can use
    # "i" means integer, and 0 is the starting value
    shared_counter = multiprocessing.Value("i", 0)
    p1 = multiprocessing.Process(target=increment_shared,
                                 args=(shared_counter,))
    p2 = multiprocessing.Process(target=increment_shared,
                                 args=(shared_counter,))
    p1.start()
    p2.start()
    p1.join()
    p2.join()
    print("Process counter:", shared_counter.value)
