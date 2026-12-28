# Task 5: share one counter between two processes
import multiprocessing


def add_numbers(counter):
    for i in range(100_000):
        # The lock lets only one process change the counter at a time
        with counter.get_lock():
            counter.value += 1


if __name__ == "__main__":
    # Value keeps the number in memory that both processes can use
    # "i" means integer, and 0 is the starting value
    counter = multiprocessing.Value("i", 0)

    process_1 = multiprocessing.Process(target=add_numbers, args=(counter,))
    process_2 = multiprocessing.Process(target=add_numbers, args=(counter,))

    process_1.start()
    process_2.start()
    process_1.join()
    process_2.join()

    print("Process counter:", counter.value)
