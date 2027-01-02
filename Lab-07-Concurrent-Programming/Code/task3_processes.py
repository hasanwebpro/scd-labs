# Task 3 (Part 2): create two processes
import multiprocessing
import time


def print_numbers():
    for number in range(1, 11):
        print(f"Process 1: {number}\n", end="", flush=True)
        time.sleep(0.05)


def print_letters():
    for letter in "ABCDEFGHIJKLMNOPQRSTUVWXYZ":
        print(f"Process 2: {letter}\n", end="", flush=True)
        time.sleep(0.05)


# This check is needed on Windows when we create processes
if __name__ == "__main__":
    process_1 = multiprocessing.Process(target=print_numbers)
    process_2 = multiprocessing.Process(target=print_letters)

    process_1.start()
    process_2.start()
    process_1.join()
    process_2.join()
    print("Both processes are finished")
