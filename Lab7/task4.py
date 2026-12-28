# Task 4: compare the time of 2 threads and 2 processes
import multiprocessing
import threading
import time


def count():
    # Add the numbers from 1 to 5 million without printing
    total = 0
    for number in range(1, 5_000_001):
        total += number


if __name__ == "__main__":
    # Run the loop in 2 threads
    start = time.time()
    thread_1 = threading.Thread(target=count)
    thread_2 = threading.Thread(target=count)
    thread_1.start()
    thread_2.start()
    thread_1.join()
    thread_2.join()
    print("Time of 2 threads:  ", round(time.time() - start, 3), "seconds")

    # Run the loop in 2 processes
    start = time.time()
    process_1 = multiprocessing.Process(target=count)
    process_2 = multiprocessing.Process(target=count)
    process_1.start()
    process_2.start()
    process_1.join()
    process_2.join()
    print("Time of 2 processes:", round(time.time() - start, 3), "seconds")
