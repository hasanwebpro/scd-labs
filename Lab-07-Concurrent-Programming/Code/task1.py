# Task 1: two threads that print messages together
import threading
import time


def say_hello(name):
    for number in range(1, 6):
        # \n is written inside the text so two lines never join together
        print(f"Hello from {name} ({number})\n", end="")
        time.sleep(0.1)  # wait a little so the other thread gets a turn


if __name__ == "__main__":
    # Create the two threads
    thread_a = threading.Thread(target=say_hello, args=("A",))
    thread_b = threading.Thread(target=say_hello, args=("B",))

    # Start both threads
    thread_a.start()
    thread_b.start()

    # Wait until both threads are finished
    thread_a.join()
    thread_b.join()
    print("Both threads are finished")
